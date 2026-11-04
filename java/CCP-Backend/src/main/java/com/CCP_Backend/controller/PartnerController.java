package com.CCP_Backend.controller;

import com.CCP_Backend.entity.PartnerProfile;
import com.CCP_Backend.entity.PartnerRequest;
import com.CCP_Backend.repository.PartnerProfileRepository;
import com.CCP_Backend.repository.PartnerRequestRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/partners")
public class PartnerController {

    private final PartnerProfileRepository profileRepository;
    private final PartnerRequestRepository requestRepository;

    public PartnerController(PartnerProfileRepository profileRepository, PartnerRequestRepository requestRepository) {
        this.profileRepository = profileRepository;
        this.requestRepository = requestRepository;
    }

    // 1. Search / match partners by course + goal (`GET /api/partners`)[cite: 3]
    @GetMapping
    public ResponseEntity<List<PartnerProfile>> searchPartners(
            @RequestParam(required = false) Long courseId,
            @RequestParam(required = false) String goal) {
        
        if (courseId != null && goal != null) {
            return ResponseEntity.ok(profileRepository.findByCourseIdAndGoalAndIsActive(courseId, goal, true));
        } else if (courseId != null) {
            return ResponseEntity.ok(profileRepository.findByCourseIdAndIsActive(courseId, true));
        } else if (goal != null) {
            return ResponseEntity.ok(profileRepository.findByGoalAndIsActive(goal, true));
        }
        return ResponseEntity.ok(profileRepository.findByIsActive(true));
    }

    // 2. Create or update the user's listing (`POST /api/partners/profile`)[cite: 3]
    @PostMapping("/profile")
    public ResponseEntity<PartnerProfile> upsertProfile(@RequestBody PartnerProfile profile) {
        PartnerProfile saved = profileRepository.save(profile);
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    // 3. Remove a listing (`DELETE /api/partners/profile/:id`)[cite: 3]
    @DeleteMapping("/profile/{id}")
    public ResponseEntity<?> deleteProfile(@PathVariable Long id) {
        if (!profileRepository.existsById(id)) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Profile not found"));
        }
        profileRepository.deleteById(id);
        return ResponseEntity.ok(Map.of("message", "Listing removed successfully"));
    }

    // 4. Send a connect request to a classmate (`POST /api/partners/:userId/connect`)[cite: 3]
    @PostMapping("/{userId}/connect")
    public ResponseEntity<?> sendConnectRequest(
            @PathVariable Long userId, 
            @RequestBody Map<String, Object> requestBody) {
        
        Long fromUserId = Long.valueOf(requestBody.get("fromUserId").toString());
        Long courseId = Long.valueOf(requestBody.get("courseId").toString());

        if (fromUserId.equals(userId)) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("error", "Cannot connect with yourself"));
        }

        PartnerRequest request = new PartnerRequest();
        request.setFromUserId(fromUserId);
        request.setToUserId(userId);
        request.setCourseId(courseId);
        request.setStatus("pending");

        PartnerRequest savedRequest = requestRepository.save(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(savedRequest);
    }

    // 5. Accept or decline a request (`POST /api/partners/requests/:id/respond`)[cite: 3]
    @PostMapping("/requests/{id}/respond")
    public ResponseEntity<?> respondToRequest(
            @PathVariable Long id, 
            @RequestBody Map<String, String> responseBody) {
        
        Optional<PartnerRequest> requestOpt = requestRepository.findById(id);
        if (requestOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Request not found"));
        }

        PartnerRequest request = requestOpt.get();
        String action = responseBody.get("status"); // expected: "accepted" or "declined"

        if (!"accepted".equalsIgnoreCase(action) && !"declined".equalsIgnoreCase(action)) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("error", "Invalid status action. Use 'accepted' or 'declined'"));
        }

        request.setStatus(action.toLowerCase());
        requestRepository.save(request);

        return ResponseEntity.ok(Map.of("message", "Request " + action, "request", request));
    }
}