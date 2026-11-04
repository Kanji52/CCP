package com.CCP_Backend.repository;

import com.CCP_Backend.entity.StudySet;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface StudySetRepository extends JpaRepository<StudySet, Long> {
    List<StudySet> findByOwnerId(Long ownerId);
    List<StudySet> findByIsPublic(boolean isPublic);
}