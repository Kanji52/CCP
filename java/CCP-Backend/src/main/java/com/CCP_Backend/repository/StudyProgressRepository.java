package com.CCP_Backend.repository;

import com.CCP_Backend.entity.StudyProgress;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface StudyProgressRepository extends JpaRepository<StudyProgress, Long> {
    Optional<StudyProgress> findByUserIdAndSetId(Long userId, Long setId);

    // v2.7.0 — and any stored progress
    void deleteBySetId(Long setId);
}