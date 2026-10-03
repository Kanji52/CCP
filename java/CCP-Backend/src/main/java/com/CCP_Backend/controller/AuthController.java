package com.CCP_Backend.controller;

import com.CCP_Backend.dto.AuthDTOs.*;
import com.CCP_Backend.entity.User;
import com.CCP_Backend.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Optional;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final UserRepository userRepository;

    public AuthController(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody LoginRequest loginRequest) {
        Optional<User> userOptional = userRepository.findByAcademicId(loginRequest.getAcademicId());

        if (userOptional.isEmpty() || !userOptional.get().getPasswordHash().equals(loginRequest.getPassword())) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body("Invalid Academic ID or password");
        }

        User user = userOptional.get();
        String mockToken = "mock-bearer-token-" + user.getId();

        UserSummary userSummary = new UserSummary(
                user.getId(), user.getAcademicId(), user.getName(), user.getEmail(), user.getAvatarColor()
        );

        return ResponseEntity.ok(new LoginResponse(mockToken, userSummary));
    }

    // 1. REGISTER
    @PostMapping("/register")
    public ResponseEntity<?> register(@RequestBody RegisterRequest request) {
        if (userRepository.existsByAcademicId(request.getAcademicId())) {
            return ResponseEntity.badRequest().body("Academic ID is already registered.");
        }
        if (userRepository.existsByEmail(request.getEmail())) {
            return ResponseEntity.badRequest().body("Email is already registered.");
        }

        User newUser = new User();
        newUser.setAcademicId(request.getAcademicId());
        newUser.setName(request.getName());
        newUser.setEmail(request.getEmail());
        newUser.setPasswordHash(request.getPassword()); // Storing directly for local testing
        newUser.setAvatarColor(request.getAvatarColor() != null ? request.getAvatarColor() : "#3B82F6");

        User savedUser = userRepository.save(newUser);
        String mockToken = "mock-bearer-token-" + savedUser.getId();

        UserSummary userSummary = new UserSummary(
                savedUser.getId(), savedUser.getAcademicId(), savedUser.getName(), savedUser.getEmail(), savedUser.getAvatarColor()
        );

        return ResponseEntity.status(HttpStatus.CREATED).body(new LoginResponse(mockToken, userSummary));
    }

    // 2. GET CURRENT USER PROFILE (/api/auth/me)
    @GetMapping("/me")
    public ResponseEntity<?> getCurrentUser(@RequestHeader("Authorization") String authHeader) {
        // Extract user ID from mock token format: "Bearer mock-bearer-token-{id}"
        if (authHeader == null || !authHeader.startsWith("Bearer mock-bearer-token-")) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body("Invalid or missing Bearer token");
        }

        try {
            String idStr = authHeader.replace("Bearer mock-bearer-token-", "").trim();
            Long userId = Long.parseLong(idStr);

            Optional<User> userOptional = userRepository.findById(userId);
            if (userOptional.isEmpty()) {
                return ResponseEntity.status(HttpStatus.NOT_FOUND).body("User not found");
            }

            User user = userOptional.get();
            UserSummary summary = new UserSummary(
                    user.getId(), user.getAcademicId(), user.getName(), user.getEmail(), user.getAvatarColor()
            );

            return ResponseEntity.ok(summary);
        } catch (NumberFormatException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body("Invalid token format");
        }
    }

    // 3. LOGOUT
    @PostMapping("/logout")
    public ResponseEntity<?> logout() {
        // Simple success confirmation for token-based local setups
        return ResponseEntity.ok("Logged out successfully");
    }
}