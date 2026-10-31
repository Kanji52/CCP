package com.CCP_Backend.controller;

import com.CCP_Backend.dto.AuthDTOs.*;
import com.CCP_Backend.entity.Appeal;
import com.CCP_Backend.entity.User;
import com.CCP_Backend.repository.AppealRepository;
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

    // 1. LOGIN
    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@RequestBody LoginRequest request) {
        Optional<User> userOpt = userRepository.findByAcademicId(request.getAcademicId());

        // Case A: Not in DB
        if (userOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(new AuthResponse("not_found"));
        }

        User user = userOpt.get();

        // Case B: In DB, not activated
        if (Boolean.FALSE.equals(user.getIsActivated())) {
            UserDTO activationUser = new UserDTO(
                    user.getAcademicId(), user.getName(), user.getEmail(), user.getGender(), null, null
            );
            return ResponseEntity.ok(new AuthResponse("activation_required", null, activationUser));
        }

        // Case C: Wrong password
        if (!user.getPasswordHash().equals(request.getPassword())) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(new AuthResponse("invalid_credentials"));
        }

        // Case C: Activated + correct password
        String token = "bearer-token-" + user.getAcademicId();
        UserDTO fullUser = new UserDTO(
                user.getAcademicId(), user.getName(), user.getEmail(), user.getGender(), user.getRole(), user.getAvatarColor()
        );

        return ResponseEntity.ok(new AuthResponse("ok", token, fullUser));
    }

    // 2. ACTIVATE
    @PostMapping("/activate")
    public ResponseEntity<AuthResponse> activate(@RequestBody ActivateRequest request) {
        Optional<User> userOpt = userRepository.findByAcademicId(request.getAcademicId());

        if (userOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(new AuthResponse("not_found"));
        }

        User user = userOpt.get();
        user.setPasswordHash(request.getPassword());
        user.setIsActivated(true);
        userRepository.save(user);

        String token = "bearer-token-" + user.getAcademicId();
        UserDTO fullUser = new UserDTO(
                user.getAcademicId(), user.getName(), user.getEmail(), user.getGender(),
                user.getRole() != null ? user.getRole() : "student",
                user.getAvatarColor() != null ? user.getAvatarColor() : "#4f46e5"
        );

        return ResponseEntity.ok(new AuthResponse("ok", token, fullUser));
    }

    // 3. REGISTER
    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(@RequestBody RegisterRequest request) {
        if (userRepository.existsByAcademicId(request.getAcademicId()) || userRepository.existsByEmail(request.getEmail())) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(new AuthResponse("already_exists"));
        }

        User newUser = new User();
        newUser.setAcademicId(request.getAcademicId());
        newUser.setName(request.getName());
        newUser.setEmail(request.getEmail());
        newUser.setGender(request.getGender() != null ? request.getGender() : "m");
        newUser.setPasswordHash(request.getPassword());
        newUser.setRole("student");
        newUser.setAvatarColor("#4f46e5");
        newUser.setIsActivated(true);

        userRepository.save(newUser);

        String token = "bearer-token-" + newUser.getAcademicId();
        UserDTO fullUser = new UserDTO(
                newUser.getAcademicId(), newUser.getName(), newUser.getEmail(), newUser.getGender(), newUser.getRole(), newUser.getAvatarColor()
        );

        return ResponseEntity.status(HttpStatus.CREATED).body(new AuthResponse("ok", token, fullUser));
    }

    // 4. ME
    @GetMapping("/me")
    public ResponseEntity<?> me(@RequestHeader(value = "Authorization", required = false) String authHeader) {
        if (authHeader == null || !authHeader.startsWith("Bearer bearer-token-")) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(new AuthResponse("unauthorized"));
        }

        String academicId = authHeader.replace("Bearer bearer-token-", "").trim();
        Optional<User> userOpt = userRepository.findByAcademicId(academicId);

        if (userOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(new AuthResponse("not_found"));
        }

        User user = userOpt.get();
        UserDTO fullUser = new UserDTO(
                user.getAcademicId(), user.getName(), user.getEmail(), user.getGender(), user.getRole(), user.getAvatarColor()
        );

        return ResponseEntity.ok(java.util.Map.of("user", fullUser));
    }

    // 5. LOGOUT
    @PostMapping("/logout")
    public ResponseEntity<AuthResponse> logout() {
        return ResponseEntity.ok(new AuthResponse("ok"));
    }
    
}