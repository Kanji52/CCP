package com.CCP_Backend.repository;

import com.CCP_Backend.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByAcademicId(String academicId);
    boolean existsByAcademicId(String academicId);
    boolean existsByEmail(String email);
}