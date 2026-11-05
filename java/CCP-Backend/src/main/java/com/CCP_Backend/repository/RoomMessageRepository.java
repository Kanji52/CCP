package com.CCP_Backend.repository;

import com.CCP_Backend.entity.RoomMessage;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface RoomMessageRepository extends JpaRepository<RoomMessage, Long> {
    List<RoomMessage> findByRoomIdOrderBySentAtAsc(Long roomId);
}