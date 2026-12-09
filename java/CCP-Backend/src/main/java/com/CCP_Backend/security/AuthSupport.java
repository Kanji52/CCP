package com.CCP_Backend.security;

import com.CCP_Backend.entity.User;
import com.CCP_Backend.repository.UserRepository;
import org.springframework.stereotype.Component;

/**
 * v2.7.0 — one place that answers "who is calling?".
 *
 * Why this exists. AdminController used to recognise a caller by the literal string
 * "Bearer bearer-token-&lt;academicId&gt;". That was wrong in two separate ways:
 *
 *   1. AuthController issues a signed JWT at login, and the front end sends that. The header
 *      therefore never started with "bearer-token-", so isAdmin() returned false for everyone
 *      and EVERY /api/admin route answered 403 — including to real admin accounts.
 *   2. The old form carried no signature at all, so anyone who knew an admin's academic ID
 *      could send "Bearer bearer-token-441001" by hand and be treated as that admin.
 *
 * Validating the JWT and then reading the account out of the database fixes both at once.
 */
@Component
public class AuthSupport {

    private final JwtUtil jwtUtil;
    private final UserRepository userRepository;

    public AuthSupport(JwtUtil jwtUtil, UserRepository userRepository) {
        this.jwtUtil = jwtUtil;
        this.userRepository = userRepository;
    }

    /** The signed-in account, or null if the header is missing, malformed, expired or unknown. */
    public User caller(String authHeader) {
        if (authHeader == null || !authHeader.startsWith("Bearer ")) return null;
        String token = authHeader.substring(7).trim();
        if (token.isEmpty() || !jwtUtil.validateToken(token)) return null;
        String academicId;
        try {
            academicId = jwtUtil.extractAcademicId(token);
        } catch (Exception e) {
            return null;
        }
        if (academicId == null || academicId.isBlank()) return null;
        return userRepository.findByAcademicId(academicId).orElse(null);
    }

    public boolean isAdmin(User u) {
        return u != null && "admin".equalsIgnoreCase(u.getRole());
    }

    public boolean isAdmin(String authHeader) {
        return isAdmin(caller(authHeader));
    }

    /** True for the row's own owner, and for any admin. */
    public boolean ownsOrAdmin(User u, Long ownerId) {
        if (u == null) return false;
        if (isAdmin(u)) return true;
        return ownerId != null && ownerId.equals(u.getId());
    }
}
