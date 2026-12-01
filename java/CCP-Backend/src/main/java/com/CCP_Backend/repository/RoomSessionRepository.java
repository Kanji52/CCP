package com.CCP_Backend.repository;

import com.CCP_Backend.entity.RoomSession;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface RoomSessionRepository extends JpaRepository<RoomSession, Long> {
    List<RoomSession> findByRoomId(Long roomId);
}