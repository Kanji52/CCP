package com.CCP_Backend.dto;

public class AuthDTOs {

    public static class LoginRequest {
        private String academicId;
        private String password;

        public String getAcademicId() { return academicId; }
        public void setAcademicId(String academicId) { this.academicId = academicId; }

        public String getPassword() { return password; }
        public void setPassword(String password) { this.password = password; }
    }

    public static class UserSummary {
        private Long id;
        private String academicId;
        private String name;
        private String email;
        private String avatarColor;

        public UserSummary(Long id, String academicId, String name, String email, String avatarColor) {
            this.id = id;
            this.academicId = academicId;
            this.name = name;
            this.email = email;
            this.avatarColor = avatarColor;
        }

        public Long getId() { return id; }
        public String getAcademicId() { return academicId; }
        public String getName() { return name; }
        public String getEmail() { return email; }
        public String getAvatarColor() { return avatarColor; }
    }

    public static class LoginResponse {
        private String token;
        private UserSummary user;

        public LoginResponse(String token, UserSummary user) {
            this.token = token;
            this.user = user;
        }

        public String getToken() { return token; }
        public UserSummary getUser() { return user; }
    }
    
    public static class RegisterRequest {
        private String academicId;
        private String name;
        private String email;
        private String password;
        private String avatarColor;

        public String getAcademicId() { return academicId; }
        public void setAcademicId(String academicId) { this.academicId = academicId; }

        public String getName() { return name; }
        public void setName(String name) { this.name = name; }

        public String getEmail() { return email; }
        public void setEmail(String email) { this.email = email; }

        public String getPassword() { return password; }
        public void setPassword(String password) { this.password = password; }

        public String getAvatarColor() { return avatarColor; }
        public void setAvatarColor(String avatarColor) { this.avatarColor = avatarColor; }
    }
}