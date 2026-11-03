package com.CCP_Backend.security;

import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.stereotype.Component;

@Component
public class JwtChannelInterceptor implements ChannelInterceptor {

    private final JwtUtil jwtUtil;

    public JwtChannelInterceptor(JwtUtil jwtUtil) {
        this.jwtUtil = jwtUtil;
    }

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);

        // Check if the client is attempting to connect via STOMP
        if (accessor != null && StompCommand.CONNECT.equals(accessor.getCommand())) {
            // Extract the Authorization header sent by the client
            String authHeader = accessor.getFirstNativeHeader("Authorization");

            if (authHeader != null && authHeader.startsWith("Bearer ")) {
                String token = authHeader.substring(7);
                
                // Validate token
                if (jwtUtil.validateToken(token)) {
                    String academicId = jwtUtil.extractAcademicId(token);
                    // Optionally attach academicId to the session if needed later
                    accessor.setUser(() -> academicId);
                    return message;
                }
            }
            
            // Reject connection if token is missing or invalid
            throw new IllegalArgumentException("Unauthorized WebSocket connection: Invalid or missing JWT token.");
        }

        return message;
    }
}