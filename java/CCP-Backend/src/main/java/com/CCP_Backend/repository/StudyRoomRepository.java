package com.CCP_Backend.repository;

import com.CCP_Backend.entity.StudyRoom;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface StudyRoomRepository extends JpaRepository<StudyRoom, Long> {
    List<StudyRoom> findByCourseId(Long courseId);
    List<StudyRoom> findByIsLive(Boolean isLive);
}