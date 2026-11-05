package com.CCP_Backend.controller;

import com.CCP_Backend.entity.AccountAction;
import com.CCP_Backend.entity.User;
import com.CCP_Backend.repository.AccountActionRepository;
import com.CCP_Backend.repository.UserRepository;
import com.CCP_Backend.security.JwtUtil;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/admin")
public class AdminUserController {

    private final UserRepository userRepository;
    private final AccountActionRepository accountActionRepository;
    private final JwtUtil jwtUtil;

    public AdminUserController(UserRepository userRepository, 
                              AccountActionRepository accountActionRepository, 
                              JwtUtil jwtUtil) {
        this.userRepository = userRepository;
        this.accountActionRepository = accountActionRepository;
        this.jwtUtil = jwtUtil;
    }

    // Admin endpoint to block, suspend, activate, or update user roles/tutor badges (`PATCH /api/admin/users/:id`)[cite: 3]
    @PatchMapping("/users/{id}")
    public ResponseEntity<?> updateserStatusOrRole(
            @PathVariable Long id,
            @RequestHeader("Authorization") String authHeader,
            @RequestBody Map<String, Object> updates) {

        // 1. Verify admin token permissions
        if (authHeader == null || !authHeader.startsWith("Bearer ") || !jwtUtil.validateToken(authHeader.substring(7))) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Unauthorized"));
        }
        
        String adminAcademicId = jwtUtil.extractAcademicId(authHeader.substring(7));
        Optional<User> adminOpt = userRepository.findByAcademicId(adminAcademicId);
        if (adminOpt.isEmpty() || !"admin".equalsIgnoreCase(adminOpt.get().getRole())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Access denied: Admins only"));
        }

        Optional<User> targetUserOpt = userRepository.findById(id);
        if (targetUserOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "User not found"));
        }

        User targetUser = targetUserOpt.get();
        Long adminId = adminOpt.get().getId();

        // 2. Process updates
        if (updates.containsKey("role")) {
            targetUser.setRole(updates.get("role").toString());
        }
        if (updates.containsKey("tutor")) {
            targetUser.setIsTutor(Boolean.valueOf(updates.get("tutor").toString()));
        }

        if (updates.containsKey("status")) {
            String newStatus = updates.get("status").toString().toLowerCase();
            targetUser.setAccountStatus(newStatus);

            AccountAction action = new AccountAction();
            action.setUserId(targetUser.getId());
            action.setAdminId(adminId);
            action.setAction(newStatus);

            if (updates.containsKey("message")) {
                action.setMessage(updates.get("message").toString());
            }

            if ("suspended".equals(newStatus) && updates.containsKey("until")) {
                LocalDateTime untilDate = LocalDateTime.parse(updates.get("until").toString());
                targetUser.setSuspendedUntil(untilDate);
                action.setUntil(untilDate);
            } else {
                targetUser.setSuspendedUntil(null);
            }

            accountActionRepository.save(action);
        }

        userRepository.save(targetUser);
        return ResponseEntity.ok(Map.of("message", "User updated successfully", "user", targetUser));
    }
}