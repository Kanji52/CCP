package com.CCP_Backend.repository;

import com.CCP_Backend.entity.QuizSession;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface QuizSessionRepository extends JpaRepository<QuizSession, Long> {
    Optional<QuizSession> findByCode(String code);
}