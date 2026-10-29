package com.CCP_Backend.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

public class AuthDTOs {

    public static class LoginRequest {
        private String academicId;
        private String password;

        public String getAcademicId() { return academicId; }
        public void setAcademicId(String academicId) { this.academicId = academicId; }
        public String getPassword() { return password; }
        public void setPassword(String password) { this.password = password; }
    }

    public static class ActivateRequest {
        private String academicId;
        private String password;

        public String getAcademicId() { return academicId; }
        public void setAcademicId(String academicId) { this.academicId = academicId; }
        public String getPassword() { return password; }
        public void setPassword(String password) { this.password = password; }
    }

    public static class RegisterRequest {
        private String name;
        private String academicId;
        private String email;
        private String gender;
        private String password;

        public String getName() { return name; }
        public void setName(String name) { this.name = name; }
        public String getAcademicId() { return academicId; }
        public void setAcademicId(String academicId) { this.academicId = academicId; }
        public String getEmail() { return email; }
        public void setEmail(String email) { this.email = email; }
        public String getGender() { return gender; }
        public void setGender(String gender) { this.gender = gender; }
        public String getPassword() { return password; }
        public void setPassword(String password) { this.password = password; }
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public static class UserDTO {
        private String academicId;
        private String name;
        private String email;
        private String gender;
        private String role;
        private String color;

        public UserDTO(String academicId, String name, String email, String gender, String role, String color) {
            this.academicId = academicId;
            this.name = name;
            this.email = email;
            this.gender = gender;
            this.role = role;
            this.color = color;
        }

        public String getAcademicId() { return academicId; }
        public String getName() { return name; }
        public String getEmail() { return email; }
        public String getGender() { return gender; }
        public String getRole() { return role; }
        public String getColor() { return color; }
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public static class AuthResponse {
        private String status;
        private String token;
        private UserDTO user;

        public AuthResponse(String status) {
            this.status = status;
        }

        public AuthResponse(String status, String token, UserDTO user) {
            this.status = status;
            this.token = token;
            this.user = user;
        }

        public String getStatus() { return status; }
        public String getToken() { return token; }
        public UserDTO getUser() { return user; }
    }
}