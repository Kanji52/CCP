package com.CCP_Backend.repository;

import com.CCP_Backend.entity.RecordingView;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface RecordingViewRepository extends JpaRepository<RecordingView, Long> {
    List<RecordingView> findBySessionId(Long sessionId);
    List<RecordingView> findByAdminId(Long adminId);
}