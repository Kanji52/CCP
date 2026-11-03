package com.CCP_Backend.controller;

import com.CCP_Backend.entity.User;
import com.CCP_Backend.repository.UserRepository;
import com.CCP_Backend.repository.AppealRepository;
import com.CCP_Backend.repository.StudySetRepository;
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

    public AdminController(UserRepository userRepository, StudySetRepository studySetRepository, AppealRepository appealRepository) {
        this.userRepository = userRepository;
        this.studySetRepository = studySetRepository;
        this.appealRepository = appealRepository;
    }

    // Helper method to verify admin authorization[cite: 4]
    private boolean isAdmin(String authHeader) {
        if (authHeader == null || !authHeader.startsWith("Bearer bearer-token-")) {
            return false;
        }
        String academicId = authHeader.replace("Bearer bearer-token-", "").trim();
        Optional<User> userOpt = userRepository.findByAcademicId(academicId);
        return userOpt.isPresent() && "admin".equalsIgnoreCase(userOpt.get().getRole());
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
    public ResponseEntity<?> adminDeleteStudySet(@RequestHeader("Authorization") String authHeader, @PathVariable Long id) {
        if (!isAdmin(authHeader)) return ResponseEntity.status(HttpStatus.FORBIDDEN).body("Access denied: Admins only");

        if (!studySetRepository.existsById(id)) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body("Study set not found");
        }

        studySetRepository.deleteById(id);
        return ResponseEntity.ok(Map.of("message", "Study set deleted by admin"));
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