package com.CCP_Backend.controller;

import java.util.Map;
import java.util.Optional;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.CCP_Backend.entity.Appeal;
import com.CCP_Backend.entity.StudyProgress;
import com.CCP_Backend.repository.AppealRepository;
import com.CCP_Backend.repository.StudyProgressRepository;

@RestController
@RequestMapping("/api")
public class ResourceController {

    private final AppealRepository appealRepository;
    private final StudyProgressRepository studyProgressRepository;

    public ResourceController(AppealRepository appealRepository, StudyProgressRepository studyProgressRepository) {
        this.appealRepository = appealRepository;
        this.studyProgressRepository = studyProgressRepository;
    }

    // Student Endpoint: Submit an Appeal
    // POST /api/appeals
    @PostMapping("/appeals")
    public ResponseEntity<?> submitAppeal(@RequestBody Appeal appealRequest) {
        appealRequest.setId(null);
        appealRequest.setStatus("PENDING");
        
        Appeal savedAppeal = appealRepository.save(appealRequest);
        return ResponseEntity.status(HttpStatus.CREATED).body(savedAppeal);
    }
   
    
    // StudyProgress
    // 1. Get user's progress for a specific set
    // GET /api/sets/{id}/progress?userId=1
    @GetMapping("/sets/{id}/progress")
    public ResponseEntity<?> getProgress(@PathVariable Long id, @RequestParam Long userId) {
        Optional<StudyProgress> progressOpt = studyProgressRepository.findByUserIdAndSetId(userId, id);
        if (progressOpt.isEmpty()) {
            // Return default 0 progress if none exists yet
            return ResponseEntity.ok(Map.of("cardsMastered", 0, "lastPosition", 0));
        }
        return ResponseEntity.ok(progressOpt.get());
    }

    // 2. Update or create user's progress
    // PUT /api/sets/{id}/progress
    @PutMapping("/sets/{id}/progress")
    public ResponseEntity<?> updateProgress(@PathVariable Long id, @RequestBody StudyProgress progressRequest) {
        // Find existing progress for this user and set, or create a new one
        StudyProgress progress = studyProgressRepository
                .findByUserIdAndSetId(progressRequest.getUserId(), id)
                .orElse(new StudyProgress());

        progress.setUserId(progressRequest.getUserId());
        progress.setSetId(id);
        
        if (progressRequest.getCardsMastered() != null) {
            progress.setCardsMastered(progressRequest.getCardsMastered());
        }
        if (progressRequest.getLastPosition() != null) {
            progress.setLastPosition(progressRequest.getLastPosition());
        }

        StudyProgress savedProgress = studyProgressRepository.save(progress);
        return ResponseEntity.ok(savedProgress);
    }
}