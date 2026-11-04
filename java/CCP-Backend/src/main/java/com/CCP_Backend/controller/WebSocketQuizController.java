package com.CCP_Backend.controller;

import com.CCP_Backend.entity.QuizAnswerSubmission;
import com.CCP_Backend.entity.QuizQuestion;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.SendTo;
import org.springframework.stereotype.Controller;

import java.util.HashMap;
import java.util.Map;

@Controller
public class WebSocketQuizController {

    // Store live scores in-memory during the active quiz session per room
    private final Map<Long, Map<Long, Integer>> roomScores = new HashMap<>();

    // 1. Host starts a quiz question
    @MessageMapping("/quiz/{roomId}/start-question")
    @SendTo("/topic/room/{roomId}/quiz")
    public QuizQuestion broadcastQuestion(@DestinationVariable Long roomId, QuizQuestion question) {
        // Broadcasts the current question to all participants in the study room
        return question;
    }

    // 2. Student submits an answer
    @MessageMapping("/quiz/{roomId}/submit-answer")
    @SendTo("/topic/room/{roomId}/quiz/results")
    public Map<String, Object> handleAnswerSubmission(@DestinationVariable Long roomId, QuizAnswerSubmission submission) {
        // Example scoring logic (Kahoot-style: faster answer = more points)
        int earnedPoints = 0;
        
        // Assume we check against correct answer (mock check here, wire up to your service/DB as needed)
        boolean isCorrect = (submission.getSelectedOptionIndex() == 1); // Mock validation rule
        if (isCorrect) {
            earnedPoints = Math.max(100 - (int)(submission.getResponseTimeMs() / 100), 50); 
        }

        // Update room score table
        roomScores.putIfAbsent(roomId, new HashMap<>());
        Map<Long, Integer> scores = roomScores.get(roomId);
        int totalScore = scores.getOrDefault(submission.getUserId(), 0) + earnedPoints;
        scores.put(submission.getUserId(), totalScore);

        // Return updated score feedback to the room
        Map<String, Object> result = new HashMap<>();
        result.put("userId", submission.getUserId());
        result.put("userName", submission.getUserName());
        result.put("correct", isCorrect);
        result.put("pointsEarned", earnedPoints);
        result.put("totalScore", totalScore);

        return result;
    }
}