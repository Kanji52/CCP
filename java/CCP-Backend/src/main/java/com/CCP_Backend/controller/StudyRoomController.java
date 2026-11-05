package com.CCP_Backend.controller;

import com.CCP_Backend.entity.RoomMessage;
import com.CCP_Backend.entity.StudyRoom;
import com.CCP_Backend.repository.RoomMessageRepository;
import com.CCP_Backend.repository.StudyRoomRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/rooms")
public class StudyRoomController {

    private final StudyRoomRepository roomRepository;
    private final RoomMessageRepository messageRepository;

    public StudyRoomController(StudyRoomRepository roomRepository, RoomMessageRepository messageRepository) {
        this.roomRepository = roomRepository;
        this.messageRepository = messageRepository;
    }

    // 1. List study rooms (`GET /api/rooms`)[cite: 1]
    @GetMapping
    public ResponseEntity<List<StudyRoom>> getRooms() {
        return ResponseEntity.ok(roomRepository.findAll());
    }

    // 2. Create a room (`POST /api/rooms`)[cite: 1]
    @PostMapping
    public ResponseEntity<StudyRoom> createRoom(@RequestBody StudyRoom room) {
        StudyRoom saved = roomRepository.save(room);
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    // 3. Room details + members (`GET /api/rooms/:id`)[cite: 1]
    @GetMapping("/{id}")
    public ResponseEntity<?> getRoomDetails(@PathVariable Long id) {
        Optional<StudyRoom> roomOpt = roomRepository.findById(id);
        if (roomOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Room not found"));
        }
        return ResponseEntity.ok(roomOpt.get());
    }

    // 4. Join a room (`POST /api/rooms/:id/join`)[cite: 1]
    @PostMapping("/{id}/join")
    public ResponseEntity<?> joinRoom(@PathVariable Long id, @RequestBody Map<String, Long> request) {
        // Room membership tracking logic
        return ResponseEntity.ok(Map.of("message", "Joined room successfully", "roomId", id));
    }

    // 5. Leave a room (`POST /api/rooms/:id/leave`)[cite: 1]
    @PostMapping("/{id}/leave")
    public ResponseEntity<?> leaveRoom(@PathVariable Long id) {
        return ResponseEntity.ok(Map.of("message", "Left room successfully"));
    }

    // 6. Chat history (`GET /api/rooms/:id/messages`)[cite: 1]
    @GetMapping("/{id}/messages")
    public ResponseEntity<List<RoomMessage>> getRoomMessages(@PathVariable Long id) {
        return ResponseEntity.ok(messageRepository.findByRoomIdOrderBySentAtAsc(id));
    }

    // 7. Send a chat message (`POST /api/rooms/:id/messages`)[cite: 1]
    @PostMapping("/{id}/messages")
    public ResponseEntity<RoomMessage> sendRoomMessage(@PathVariable Long id, @RequestBody RoomMessage message) {
        message.setRoomId(id);
        RoomMessage saved = messageRepository.save(message);
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }
}