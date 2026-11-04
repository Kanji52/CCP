package com.CCP_Backend.repository;

import com.CCP_Backend.entity.QuizPlayer;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface QuizPlayerRepository extends JpaRepository<QuizPlayer, Long> {
    List<QuizPlayer> findBySessionIdOrderByScoreDesc(Long sessionId);
}