package com.CCP_Backend.controller;

import com.CCP_Backend.entity.User;
import com.CCP_Backend.repository.UserRepository;
import com.CCP_Backend.repository.AppealRepository;
import com.CCP_Backend.repository.StudySetRepository;
import com.CCP_Backend.repository.CardRepository;
import com.CCP_Backend.repository.SetSaveRepository;
import com.CCP_Backend.repository.SetRatingRepository;
import com.CCP_Backend.repository.StudyProgressRepository;
import com.CCP_Backend.entity.Card;
import com.CCP_Backend.entity.StudySet;
import com.CCP_Backend.security.AuthSupport;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final UserRepository userRepository;
    private final StudySetRepository studySetRepository;
    private final AppealRepository appealRepository;
    private final CardRepository cardRepository;
    private final SetSaveRepository setSaveRepository;
    private final SetRatingRepository setRatingRepository;
    private final StudyProgressRepository studyProgressRepository;
    private final AuthSupport auth;

    public AdminController(UserRepository userRepository, StudySetRepository studySetRepository,
                           AppealRepository appealRepository, CardRepository cardRepository,
                           SetSaveRepository setSaveRepository, SetRatingRepository setRatingRepository,
                           StudyProgressRepository studyProgressRepository, AuthSupport auth) {
        this.userRepository = userRepository;
        this.studySetRepository = studySetRepository;
        this.appealRepository = appealRepository;
        this.cardRepository = cardRepository;
        this.setSaveRepository = setSaveRepository;
        this.setRatingRepository = setRatingRepository;
        this.studyProgressRepository = studyProgressRepository;
        this.auth = auth;
    }

    /* Helper method to verify admin authorization.
     *
     * v2.7.0 — rewritten. It used to look for "Bearer bearer-token-<academicId>", but login
     * returns a signed JWT, so the test never passed and EVERY route in this controller
     * answered 403, to real admins included. The old form was also unsigned, so anyone who
     * knew an admin's academic ID could type the header themselves. AuthSupport validates
     * the JWT signature and expiry and then reads the account from the database. */
    private boolean isAdmin(String authHeader) {
        return auth.isAdmin(authHeader);
    }

    // 1 & 2. See and Modify Accounts (Customer Support)[cite: 5]
    @GetMapping("/users")
    public ResponseEntity<?> getAllUsers(@RequestHeader("Authorization") String authHeader) {
        if (!isAdmin(authHeader)) return ResponseEntity.status(HttpStatus.FORBIDDEN).body("Access denied: Admins only");
        return ResponseEntity.ok(userRepository.findAll());
    }

    @PutMapping("/users/{id}")
    public ResponseEntity<?> modifyUserAccount(@RequestHeader("Authorization") String authHeader, 
                                               @PathVariable Long id, 
                                               @RequestBody User updatedDetails) {
        if (!isAdmin(authHeader)) return ResponseEntity.status(HttpStatus.FORBIDDEN).body("Access denied: Admins only");

        Optional<User> userOpt = userRepository.findById(id);
        if (userOpt.isEmpty()) return ResponseEntity.status(HttpStatus.NOT_FOUND).body("User not found");

        User user = userOpt.get();
        if (updatedDetails.getName() != null) user.setName(updatedDetails.getName());
        if (updatedDetails.getEmail() != null) user.setEmail(updatedDetails.getEmail());
        if (updatedDetails.getRole() != null) user.setRole(updatedDetails.getRole());

        userRepository.save(user);
        return ResponseEntity.ok(user);
    }

    // 3. Ban / Suspend Accounts[cite: 5]
    @PostMapping("/users/{id}/status")
    public ResponseEntity<?> updateAccountStatus(@RequestHeader("Authorization") String authHeader,
                                                 @PathVariable Long id,
                                                 @RequestBody Map<String, String> statusBody) {
        if (!isAdmin(authHeader)) return ResponseEntity.status(HttpStatus.FORBIDDEN).body("Access denied: Admins only");

        Optional<User> userOpt = userRepository.findById(id);
        if (userOpt.isEmpty()) return ResponseEntity.status(HttpStatus.NOT_FOUND).body("User not found");

        User user = userOpt.get();
        String newStatus = statusBody.get("status"); // e.g., "BANNED", "SUSPENDED", "ACTIVE"
        user.setAccountStatus(newStatus);
        userRepository.save(user);

        return ResponseEntity.ok(Map.of("message", "Account status updated to " + newStatus));
    }

    // 5. Access and Modify All Study Sets (Universal Content Moderation)[cite: 5]
    @DeleteMapping("/sets/{id}")
    @Transactional
    public ResponseEntity<?> adminDeleteStudySet(@RequestHeader(value = "Authorization", required = false) String authHeader, @PathVariable Long id) {
        if (!isAdmin(authHeader)) return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("status", "forbidden", "error", "Access denied: Admins only"));

        if (!studySetRepository.existsById(id)) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("status", "not_found", "error", "Study set not found"));
        }

        // v2.7.0: nothing in the schema cascades, so the rows pointing at this set go first.
        // Without this a set that anyone had saved, rated or studied could not be deleted at all.
        cardRepository.deleteBySetId(id);
        setSaveRepository.deleteBySetId(id);
        setRatingRepository.deleteBySetId(id);
        studyProgressRepository.deleteBySetId(id);
        studySetRepository.deleteById(id);
        return ResponseEntity.ok(Map.of("status", "deleted", "id", id, "message", "Study set deleted by admin"));
    }

    /* ---------------------------------------------------------------- v2.7.0
       The admin page needs the real sets. js/admin-watch.js was rendering AW_SETS,
       eight hard-coded sample sets, so nothing an admin did there touched real data.
       ---------------------------------------------------------------- */

    // GET /api/admin/sets — every set, private and hidden ones included.
    @GetMapping("/sets")
    public ResponseEntity<?> adminListSets(@RequestHeader(value = "Authorization", required = false) String authHeader) {
        if (!isAdmin(authHeader)) return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("status", "forbidden", "error", "Access denied: Admins only"));

        java.util.List<Map<String, Object>> out = new java.util.ArrayList<>();
        for (StudySet s : studySetRepository.findAll()) {
            Map<String, Object> row = new java.util.HashMap<>();
            row.put("id", s.getId());
            row.put("title", s.getTitle());
            row.put("ownerId", s.getOwnerId());
            row.put("courseId", s.getCourseId());
            row.put("color", s.getColor());
            row.put("isPublic", s.getIsPublic());
            row.put("hidden", s.getHidden());
            row.put("createdAt", s.getCreatedAt());
            row.put("cardCount", cardRepository.findBySetIdOrderByPositionAsc(s.getId()).size());
            User owner = s.getOwnerId() == null ? null : userRepository.findById(s.getOwnerId()).orElse(null);
            row.put("ownerName", owner == null ? null : owner.getName());
            row.put("ownerAcademicId", owner == null ? null : owner.getAcademicId());
            out.add(row);
        }
        return ResponseEntity.ok(out);
    }

    // GET /api/admin/sets/{id} — one set with all its cards.
    @GetMapping("/sets/{id}")
    public ResponseEntity<?> adminGetSet(@RequestHeader(value = "Authorization", required = false) String authHeader, @PathVariable Long id) {
        if (!isAdmin(authHeader)) return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("status", "forbidden", "error", "Access denied: Admins only"));

        StudySet s = studySetRepository.findById(id).orElse(null);
        if (s == null) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("status", "not_found", "error", "Study set not found"));

        java.util.List<Map<String, Object>> cards = new java.util.ArrayList<>();
        for (Card c : cardRepository.findBySetIdOrderByPositionAsc(id)) {
            Map<String, Object> cd = new java.util.HashMap<>();
            cd.put("id", c.getId());
            cd.put("question", c.getQuestion());
            cd.put("answer", c.getAnswer());
            cards.add(cd);
        }
        User owner = s.getOwnerId() == null ? null : userRepository.findById(s.getOwnerId()).orElse(null);
        Map<String, Object> out = new java.util.HashMap<>();
        out.put("id", s.getId());
        out.put("title", s.getTitle());
        out.put("ownerId", s.getOwnerId());
        out.put("ownerName", owner == null ? null : owner.getName());
        out.put("ownerAcademicId", owner == null ? null : owner.getAcademicId());
        out.put("courseId", s.getCourseId());
        out.put("color", s.getColor());
        out.put("isPublic", s.getIsPublic());
        out.put("hidden", s.getHidden());
        out.put("quizCfg", s.getQuizCfg());
        out.put("createdAt", s.getCreatedAt());
        out.put("cards", cards);
        return ResponseEntity.ok(out);
    }

    // PUT /api/admin/sets/{id} — hide/show, and edit any set as moderation.
    @PutMapping("/sets/{id}")
    public ResponseEntity<?> adminUpdateSet(@RequestHeader(value = "Authorization", required = false) String authHeader,
                                            @PathVariable Long id,
                                            @RequestBody Map<String, Object> body) {
        if (!isAdmin(authHeader)) return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("status", "forbidden", "error", "Access denied: Admins only"));

        StudySet s = studySetRepository.findById(id).orElse(null);
        if (s == null) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("status", "not_found", "error", "Study set not found"));

        if (body.containsKey("hidden"))   s.setHidden(Boolean.valueOf(String.valueOf(body.get("hidden"))));
        if (body.containsKey("isPublic")) s.setIsPublic(Boolean.valueOf(String.valueOf(body.get("isPublic"))));
        if (body.containsKey("title")) {
            String t = String.valueOf(body.get("title")).trim();
            if (t.isEmpty()) return ResponseEntity.badRequest().body(Map.of("status", "bad_request", "error", "A set needs a title"));
            s.setTitle(t);
        }
        if (body.get("courseId") != null) s.setCourseId(Long.valueOf(String.valueOf(body.get("courseId"))));
        if (body.containsKey("color"))    s.setColor(body.get("color") == null ? null : String.valueOf(body.get("color")));

        studySetRepository.save(s);
        return ResponseEntity.ok(s);
    }
    
    // 4. View All Appeals (Admin)
    @GetMapping("/appeals")
    public ResponseEntity<?> getAllAppeals(@RequestHeader("Authorization") String authHeader) {
        if (!isAdmin(authHeader)) return ResponseEntity.status(HttpStatus.FORBIDDEN).body("Access denied: Admins only");
        return ResponseEntity.ok(appealRepository.findAll());
    }

    // 5. Accept or Reject Appeal with Reasons (Admin)
    @PutMapping("/appeals/{id}")
    public ResponseEntity<?> reviewAppeal(@RequestHeader("Authorization") String authHeader,
                                         @PathVariable Long id,
                                         @RequestBody Map<String, String> reviewBody) {
        if (!isAdmin(authHeader)) return ResponseEntity.status(HttpStatus.FORBIDDEN).body("Access denied: Admins only");

        java.util.Optional<com.CCP_Backend.entity.Appeal> appealOpt = appealRepository.findById(id);
        if (appealOpt.isEmpty()) return ResponseEntity.status(HttpStatus.NOT_FOUND).body("Appeal not found");

        com.CCP_Backend.entity.Appeal appeal = appealOpt.get();
        String newStatus = reviewBody.get("status"); // e.g., "ACCEPTED" or "REJECTED"
        String adminNotes = reviewBody.get("adminNotes"); // reason/feedback

        if (newStatus != null) appeal.setStatus(newStatus.toUpperCase());
        if (adminNotes != null) appeal.setAdminNotes(adminNotes);

        appealRepository.save(appeal);

        // If accepted, you can automatically reactivate the user's account
        if ("ACCEPTED".equalsIgnoreCase(newStatus)) {
            java.util.Optional<User> userOpt = userRepository.findById(appeal.getUserId());
            if (userOpt.isPresent()) {
                User user = userOpt.get();
                user.setAccountStatus("ACTIVE");
                userRepository.save(user);
            }
        }

        return ResponseEntity.ok(Map.of("message", "Appeal updated successfully", "appeal", appeal));
    }
}