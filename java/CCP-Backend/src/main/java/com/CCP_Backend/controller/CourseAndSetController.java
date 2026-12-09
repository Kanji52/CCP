package com.CCP_Backend.controller;

import com.CCP_Backend.entity.Course;
import com.CCP_Backend.entity.StudySet;
import com.CCP_Backend.entity.User;
import com.CCP_Backend.repository.CardRepository;
import com.CCP_Backend.repository.CourseRepository;
import com.CCP_Backend.repository.SetRatingRepository;
import com.CCP_Backend.repository.SetSaveRepository;
import com.CCP_Backend.repository.StudyProgressRepository;
import com.CCP_Backend.repository.StudySetRepository;
import com.CCP_Backend.security.AuthSupport;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class CourseAndSetController {

    private final CourseRepository courseRepository;
    private final StudySetRepository studySetRepository;
    private final CardRepository cardRepository;
    private final SetSaveRepository setSaveRepository;
    private final SetRatingRepository setRatingRepository;
    private final StudyProgressRepository studyProgressRepository;
    private final AuthSupport auth;

    public CourseAndSetController(CourseRepository courseRepository,
                                  StudySetRepository studySetRepository,
                                  CardRepository cardRepository,
                                  SetSaveRepository setSaveRepository,
                                  SetRatingRepository setRatingRepository,
                                  StudyProgressRepository studyProgressRepository,
                                  AuthSupport auth) {
        this.courseRepository = courseRepository;
        this.studySetRepository = studySetRepository;
        this.cardRepository = cardRepository;
        this.setSaveRepository = setSaveRepository;
        this.setRatingRepository = setRatingRepository;
        this.studyProgressRepository = studyProgressRepository;
        this.auth = auth;
    }

    // GET /api/courses
    @GetMapping("/courses")
    public ResponseEntity<List<Course>> getCourses() {
        return ResponseEntity.ok(courseRepository.findAll());
    }

    // GET /api/sets (lists study sets)
    // v2.7.0: a set an admin has hidden is left out for everyone except admins. The author is not
    // told, which is what the Terms of Use and the admin page already describe.
    @GetMapping("/sets")
    public ResponseEntity<List<StudySet>> getStudySets(
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @RequestParam(required = false) Long ownerId) {
        List<StudySet> all = (ownerId != null)
                ? studySetRepository.findByOwnerId(ownerId)
                : studySetRepository.findAll();
        if (auth.isAdmin(authHeader)) return ResponseEntity.ok(all);
        all.removeIf(StudySet::getHidden);
        return ResponseEntity.ok(all);
    }

    // POST /api/sets (create a set)
    @PostMapping("/sets")
    public ResponseEntity<StudySet> createStudySet(@RequestBody StudySet studySet) {
        StudySet savedSet = studySetRepository.save(studySet);
        return ResponseEntity.status(201).body(savedSet);
    }

    /* ------------------------------------------------------------------ v2.7.0
       DELETE /api/sets/{id} — a student deletes their OWN set.

       This route did not exist. js/studysets.js was calling DELETE /api/admin/sets/{id}
       instead, which is admin-only, so the server answered 403, the browser ignored the
       answer, removed the set from its own list, and the set came back on the next reload.
       ------------------------------------------------------------------ */
    @DeleteMapping("/sets/{id}")
    @Transactional
    public ResponseEntity<?> deleteStudySet(
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @PathVariable Long id) {

        User me = auth.caller(authHeader);
        if (me == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("status", "unauthorised", "error", "Sign in first"));
        }
        StudySet set = studySetRepository.findById(id).orElse(null);
        if (set == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("status", "not_found", "error", "Study set not found"));
        }
        if (!auth.ownsOrAdmin(me, set.getOwnerId())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("status", "forbidden", "error", "This set belongs to someone else"));
        }
        // Nothing in the schema cascades, so the rows that point at this set go first.
        cardRepository.deleteBySetId(id);
        setSaveRepository.deleteBySetId(id);
        setRatingRepository.deleteBySetId(id);
        studyProgressRepository.deleteBySetId(id);
        studySetRepository.deleteById(id);
        return ResponseEntity.ok(Map.of("status", "deleted", "id", id));
    }

    /* ------------------------------------------------------------------ v2.7.0
       PUT /api/sets/{id} — edit the title, course, colour, visibility, or the saved
       Live Quiz settings. Also missing before: js/api.js setSetVisibility() called it,
       got a 404, ignored it, and "Make private" quietly reverted on the next reload.
       ------------------------------------------------------------------ */
    @PutMapping("/sets/{id}")
    public ResponseEntity<?> updateStudySet(
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @PathVariable Long id,
            @RequestBody Map<String, Object> body) {

        User me = auth.caller(authHeader);
        if (me == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("status", "unauthorised", "error", "Sign in first"));
        }
        StudySet set = studySetRepository.findById(id).orElse(null);
        if (set == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("status", "not_found", "error", "Study set not found"));
        }
        if (!auth.ownsOrAdmin(me, set.getOwnerId())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("status", "forbidden", "error", "This set belongs to someone else"));
        }

        if (body.containsKey("title")) {
            String t = String.valueOf(body.get("title")).trim();
            if (t.isEmpty()) {
                return ResponseEntity.badRequest()
                        .body(Map.of("status", "bad_request", "error", "A set needs a title"));
            }
            set.setTitle(t);
        }
        if (body.get("courseId") != null) {
            set.setCourseId(Long.valueOf(String.valueOf(body.get("courseId"))));
        }
        if (body.containsKey("color")) {
            set.setColor(body.get("color") == null ? null : String.valueOf(body.get("color")));
        }
        if (body.containsKey("isPublic")) {
            set.setIsPublic(Boolean.valueOf(String.valueOf(body.get("isPublic"))));
        }
        // v2.7.0 Live Quiz presets: the host's saved settings travel with the set, so hosting it
        // again reuses them. Sent as a JSON string; null clears it back to the standard settings.
        if (body.containsKey("quizCfg")) {
            Object q = body.get("quizCfg");
            set.setQuizCfg(q == null ? null : String.valueOf(q));
        }
        // "hidden" is deliberately NOT accepted here — only an admin may hide a set, through
        // PUT /api/admin/sets/{id}, so an author cannot clear a moderation decision themselves.

        StudySet saved = studySetRepository.save(set);
        return ResponseEntity.ok(saved);
    }
}
