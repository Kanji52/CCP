package com.CCP_Backend.controller;

import com.CCP_Backend.entity.QuizAnswer;
import com.CCP_Backend.entity.QuizPlayer;
import com.CCP_Backend.entity.QuizSession;
import com.CCP_Backend.repository.QuizAnswerRepository;
import com.CCP_Backend.repository.QuizPlayerRepository;
import com.CCP_Backend.repository.QuizSessionRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

@RestController
@RequestMapping("/api/quiz")
public class QuizController {

    private final QuizSessionRepository sessionRepository;
    private final QuizPlayerRepository playerRepository;
    private final QuizAnswerRepository answerRepository;

    public QuizController(QuizSessionRepository sessionRepository, 
                          QuizPlayerRepository playerRepository, 
                          QuizAnswerRepository answerRepository) {
        this.sessionRepository = sessionRepository;
        this.playerRepository = playerRepository;
        this.answerRepository = answerRepository;
    }

    // 1. Host creates a live session from a set; returns join code (`POST /api/quiz/sessions`)[cite: 3]
    @PostMapping("/sessions")
    public ResponseEntity<QuizSession> createSession(@RequestBody Map<String, Object> request) {
        Long setId = Long.valueOf(request.get("setId").toString());
        Long hostId = Long.valueOf(request.get("hostId").toString());

        // Generate a random 6-character uppercase join code
        String joinCode = UUID.randomUUID().toString().substring(0, 6).toUpperCase();

        QuizSession session = new QuizSession();
        session.setSetId(setId);
        session.setHostId(hostId);
        session.setCode(joinCode);
        session.setStatus("lobby");

        QuizSession savedSession = sessionRepository.save(session);
        return ResponseEntity.status(HttpStatus.CREATED).body(savedSession);
    }

    // 2. Join a lobby using a code (`POST /api/quiz/sessions/:code/join`)[cite: 3]
    @PostMapping("/sessions/{code}/join")
    public ResponseEntity<?> joinSession(@PathVariable String code, @RequestBody Map<String, Object> request) {
        Optional<QuizSession> sessionOpt = sessionRepository.findByCode(code);
        if (sessionOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Quiz session not found"));
        }

        QuizSession session = sessionOpt.get();
        if (!"lobby".equalsIgnoreCase(session.getStatus())) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of("error", "Quiz has already started or ended"));
        }

        String displayName = request.get("displayName").toString();
        Long userId = request.containsKey("userId") && request.get("userId") != null ? 
                      Long.valueOf(request.get("userId").toString()) : null;

        QuizPlayer player = new QuizPlayer();
        player.setSessionId(session.getId());
        player.setUserId(userId);
        player.setDisplayName(displayName);
        player.setScore(0);

        QuizPlayer savedPlayer = playerRepository.save(player);
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
            "message", "Joined successfully",
            "sessionId", session.getId(),
            "player", savedPlayer
        ));
    }

    // 3. Host starts the round (`POST /api/quiz/sessions/:id/start`)[cite: 3]
    @PostMapping("/sessions/{id}/start")
    public ResponseEntity<?> startSession(@PathVariable Long id) {
        Optional<QuizSession> sessionOpt = sessionRepository.findById(id);
        if (sessionOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Session not found"));
        }

        QuizSession session = sessionOpt.get();
        session.setStatus("playing");
        session.setStartedAt(LocalDateTime.now());
        sessionRepository.save(session);

        return ResponseEntity.ok(Map.of("message", "Quiz round started", "session", session));
    }

    // 4. Submit an answer (scored by speed) (`POST /api/quiz/sessions/:id/answer`)[cite: 3]
    @PostMapping("/sessions/{id}/answer")
    public ResponseEntity<?> submitAnswer(@PathVariable Long id, @RequestBody QuizAnswer answerSubmission) {
        answerSubmission.setSessionId(id);

        // Calculate speed-based bonus points (Kahoot-style: faster response = more points)
        int points = 0;
        if (Boolean.TRUE.equals(answerSubmission.getIsCorrect())) {
            int timeMs = answerSubmission.getTimeMs();
            points = Math.max(1000 - (int)(timeMs / 10), 200); // Max 1000 pts, min 200 pts
        }
        answerSubmission.setPointsAwarded(points);
        QuizAnswer savedAnswer = answerRepository.save(answerSubmission);

        // Update player's total score
        Optional<QuizPlayer> playerOpt = playerRepository.findById(answerSubmission.getPlayerId());
        if (playerOpt.isPresent()) {
            QuizPlayer player = playerOpt.get();
            player.setScore(player.getScore() + points);
            playerRepository.save(player);
        }

        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
            "message", "Answer recorded",
            "pointsAwarded", points,
            "answer", savedAnswer
        ));
    }

    // 5. Live / final scores leaderboard (`GET /api/quiz/sessions/:id/leaderboard`)[cite: 3]
    @GetMapping("/sessions/{id}/leaderboard")
    public ResponseEntity<List<QuizPlayer>> getLeaderboard(@PathVariable Long id) {
        List<QuizPlayer> players = playerRepository.findBySessionIdOrderByScoreDesc(id);
        return ResponseEntity.ok(players);
    }
}