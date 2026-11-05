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
@RequestMapping("/api")
public class StudyRoomController {

    private final StudyRoomRepository studyRoomRepository;
    private final RoomMessageRepository roomMessageRepository;

    public StudyRoomController(StudyRoomRepository studyRoomRepository, RoomMessageRepository roomMessageRepository) {
        this.studyRoomRepository = studyRoomRepository;
        this.roomMessageRepository = roomMessageRepository;
    }

    // 1. Get all study rooms (optional filter by courseId)
    @GetMapping("/rooms")
    public ResponseEntity<List<StudyRoom>> getAllRooms(@RequestParam(required = false) Long courseId) {
        if (courseId != null) {
            return ResponseEntity.ok(studyRoomRepository.findByCourseId(courseId));
        }
        return ResponseEntity.ok(studyRoomRepository.findAll());
    }

    // 2. Create a new study room
    @PostMapping("/rooms")
    public ResponseEntity<?> createRoom(@RequestBody StudyRoom roomRequest) {
        roomRequest.setId(null);
        StudyRoom savedRoom = studyRoomRepository.save(roomRequest);
        return ResponseEntity.status(HttpStatus.CREATED).body(savedRoom);
    }

    // 3. Get all chat messages for a specific room
    @GetMapping("/rooms/{id}/messages")
    public ResponseEntity<?> getRoomMessages(@PathVariable Long id) {
        if (!studyRoomRepository.existsById(id)) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Study room not found"));
        }
        List<RoomMessage> messages = roomMessageRepository.findByRoomIdOrderBySentAtAsc(id);
        return ResponseEntity.ok(messages);
    }

    // 4. Send a chat message to a specific room
    @PostMapping("/rooms/{id}/messages")
    public ResponseEntity<?> sendRoomMessage(@PathVariable Long id, @RequestBody RoomMessage messageRequest) {
        if (!studyRoomRepository.existsById(id)) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Study room not found"));
        }

        messageRequest.setId(null);
        messageRequest.setRoomId(id);

        RoomMessage savedMessage = roomMessageRepository.save(messageRequest);
        return ResponseEntity.status(HttpStatus.CREATED).body(savedMessage);
    }
}