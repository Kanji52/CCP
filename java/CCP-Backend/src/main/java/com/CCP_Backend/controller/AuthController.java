package com.CCP_Backend.controller;

import com.CCP_Backend.entity.User;
import com.CCP_Backend.repository.UserRepository;
import com.CCP_Backend.security.JwtUtil;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final UserRepository userRepository;
    private final JwtUtil jwtUtil;
    private final BCryptPasswordEncoder passwordEncoder = new BCryptPasswordEncoder();

    public AuthController(UserRepository userRepository, JwtUtil jwtUtil) {
        this.userRepository = userRepository;
        this.jwtUtil = jwtUtil;
    }

    // 1. User Registration (Now hashes the password)
    @PostMapping("/register")
    public ResponseEntity<?> registerUser(@RequestBody User newUser) {
        if (userRepository.findByAcademicId(newUser.getAcademicId()).isPresent()) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("error", "Academic ID already exists"));
        }
        
        newUser.setId(null);
        if (newUser.getRole() == null) {
            newUser.setRole("student");
        }
        newUser.setAccountStatus("ACTIVE");
        newUser.setIsActivated(true);

        // Hash the password securely before saving to database
        if (newUser.getPasswordHash() != null) {
            newUser.setPasswordHash(passwordEncoder.encode(newUser.getPasswordHash()));
        }

        User savedUser = userRepository.save(newUser);
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("message", "User registered successfully", "user", savedUser));
    }

    // 2. User Login (Verifies hashed password with BCrypt)
    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody Map<String, String> loginRequest) {
        String academicId = loginRequest.get("academicId");
        String rawPassword = loginRequest.get("password");

        Optional<User> userOpt = userRepository.findByAcademicId(academicId);
        if (userOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Invalid academic ID or password"));
        }

        User user = userOpt.get();

        // 1. CRITICAL SECURITY RULE: Verify password first before checking status
        // This stops anyone from guessing user IDs to read private suspension messages.
        if (!passwordEncoder.matches(rawPassword, user.getPasswordHash())) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Invalid academic ID or password"));
        }

        // 2. Check if a temporary suspension has already expired automatically
        if ("suspended".equalsIgnoreCase(user.getAccountStatus()) && user.getSuspendedUntil() != null) {
            if (LocalDateTime.now().isAfter(user.getSuspendedUntil())) {
                user.setAccountStatus("active");
                user.setSuspendedUntil(null);
                userRepository.save(user);
            }
        }

        // 3. Handle blocked or active suspension statuses
        if ("blocked".equalsIgnoreCase(user.getAccountStatus())) {
            Map<String, Object> errorBody = new HashMap<>();
            errorBody.put("status", "blocked");
            // Find the latest message if logged in account_actions
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(errorBody);
        }

        if ("suspended".equalsIgnoreCase(user.getAccountStatus())) {
            Map<String, Object> errorBody = new HashMap<>();
            errorBody.put("status", "suspended");
            errorBody.put("until", user.getSuspendedUntil());
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(errorBody);
        }

        if (!"active".equalsIgnoreCase(user.getAccountStatus()) && !"not activated".equalsIgnoreCase(user.getAccountStatus())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Account is inactive"));
        }

        // 4. Generate JWT token on success
        String token = jwtUtil.generateToken(user.getAcademicId());

        return ResponseEntity.ok(Map.of(
            "message", "Login successful",
            "token", token,
            "user", user
        ));
    }

    // 3. Get Current Profile via Token
    @GetMapping("/me")
    public ResponseEntity<?> getCurrentUser(@RequestHeader("Authorization") String authHeader) {
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Missing or invalid token header"));
        }

        String token = authHeader.substring(7);
        if (!jwtUtil.validateToken(token)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Invalid or expired JWT token"));
        }

        String academicId = jwtUtil.extractAcademicId(token);
        Optional<User> userOpt = userRepository.findByAcademicId(academicId);
        
        if (userOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "User not found"));
        }

        return ResponseEntity.ok(userOpt.get());
    }
}