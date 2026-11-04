package com.CCP_Backend.controller;

import com.CCP_Backend.entity.Resource;
import com.CCP_Backend.entity.SetRating;
import com.CCP_Backend.entity.SetSave;
import com.CCP_Backend.repository.ResourceRepository;
import com.CCP_Backend.repository.SetRatingRepository;
import com.CCP_Backend.repository.SetSaveRepository;
import com.CCP_Backend.repository.StudySetRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class ResourceLibraryController {

    private final ResourceRepository resourceRepository;
    private final StudySetRepository studySetRepository;
    private final SetSaveRepository setSaveRepository;
    private final SetRatingRepository setRatingRepository;

    public ResourceLibraryController(ResourceRepository resourceRepository, 
                                     StudySetRepository studySetRepository, 
                                     SetSaveRepository setSaveRepository, 
                                     SetRatingRepository setRatingRepository) {
        this.resourceRepository = resourceRepository;
        this.studySetRepository = studySetRepository;
        this.setSaveRepository = setSaveRepository;
        this.setRatingRepository = setRatingRepository;
    }

    // 1. Get / Filter shared resources (`GET /api/resources`)[cite: 3]
    @GetMapping("/resources")
    public ResponseEntity<List<Resource>> getResources(
            @RequestParam(required = false) Long courseId,
            @RequestParam(required = false) String kind) {
        if (courseId != null && kind != null) {
            return ResponseEntity.ok(resourceRepository.findByCourseIdAndKind(courseId, kind));
        } else if (courseId != null) {
            return ResponseEntity.ok(resourceRepository.findByCourseId(courseId));
        } else if (kind != null) {
            return ResponseEntity.ok(resourceRepository.findByKind(kind));
        }
        return ResponseEntity.ok(resourceRepository.findAll());
    }

    // 2. Share a resource (`POST /api/resources`)[cite: 3]
    @PostMapping("/resources")
    public ResponseEntity<?> shareResource(@RequestBody Resource resource) {
        if (!resource.getUrl().startsWith("http://") && !resource.getUrl().startsWith("https://")) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("error", "Only http(s) links are accepted"));
        }
        Resource saved = resourceRepository.save(resource);
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    // 3. Delete a shared resource (`DELETE /api/resources/:id`)[cite: 3]
    @DeleteMapping("/resources/{id}")
    public ResponseEntity<?> deleteResource(@PathVariable Long id) {
        if (!resourceRepository.existsById(id)) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Resource not found"));
        }
        resourceRepository.deleteById(id);
        return ResponseEntity.ok(Map.of("message", "Resource deleted successfully"));
    }

    // 4. Browse public study sets in the Library (`GET /api/library`)[cite: 3]
    @GetMapping("/library")
    public ResponseEntity<?> getLibrarySets() {
        return ResponseEntity.ok(studySetRepository.findByIsPublic(true));
    }

    // 5. Save a shared set to your library (`POST /api/sets/:id/save`)[cite: 3]
    @PostMapping("/sets/{id}/save")
    public ResponseEntity<?> saveSetToLibrary(@PathVariable Long id, @RequestBody Map<String, Long> request) {
        Long userId = request.get("userId");
        if (userId == null) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("error", "userId is required"));
        }
        SetSave setSave = new SetSave(userId, id);
        setSaveRepository.save(setSave);
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("message", "Set saved to library"));
    }

    // 6. Remove a set from your library (`DELETE /api/sets/:id/save`)[cite: 3]
    @DeleteMapping("/sets/{id}/save")
    @Transactional
    public ResponseEntity<?> removeSetFromLibrary(@PathVariable Long id, @RequestParam Long userId) {
        setSaveRepository.deleteByUserIdAndSetId(userId, id);
        return ResponseEntity.ok(Map.of("message", "Set removed from library"));
    }

    // 7. Rate a shared set (1–5) (`POST /api/sets/:id/rating`)[cite: 3]
    @PostMapping("/sets/{id}/rating")
    public ResponseEntity<?> rateSet(@PathVariable Long id, @RequestBody Map<String, Object> request) {
        Long userId = Long.valueOf(request.get("userId").toString());
        Integer ratingValue = Integer.valueOf(request.get("rating").toString());

        if (ratingValue < 1 || ratingValue > 5) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("error", "Rating must be between 1 and 5"));
        }

        SetRating rating = new SetRating();
        rating.setUserId(userId);
        rating.setSetId(id);
        rating.setRating(ratingValue);

        setRatingRepository.save(rating);
        return ResponseEntity.ok(Map.of("message", "Rating saved successfully"));
    }
}