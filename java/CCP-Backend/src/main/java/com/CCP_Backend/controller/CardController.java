package com.CCP_Backend.controller;

import com.CCP_Backend.entity.Card;
import com.CCP_Backend.entity.StudySet;
import com.CCP_Backend.repository.CardRepository;
import com.CCP_Backend.repository.StudySetRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api")
public class CardController {

    private final StudySetRepository studySetRepository;
    private final CardRepository cardRepository;

    public CardController(StudySetRepository studySetRepository, CardRepository cardRepository) {
        this.studySetRepository = studySetRepository;
        this.cardRepository = cardRepository;
    }

    // 1. GET /api/sets/:id — Get one study set with its cards
    @GetMapping("/sets/{id}")
    public ResponseEntity<?> getSetWithCards(@PathVariable Long id) {
        Optional<StudySet> setOpt = studySetRepository.findById(id);
        if (setOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Study set not found"));
        }

        StudySet studySet = setOpt.get();
        List<Card> cards = cardRepository.findBySetIdOrderByPositionAsc(id);

        // Return a combined response containing the set details and its cards list
        return ResponseEntity.ok(Map.of(
                "set", studySet,
                "cards", cards
        ));
    }

    // 2. POST /api/sets/:id/cards — Add a card to a set
    @PostMapping("/sets/{id}/cards")
    public ResponseEntity<?> addCardToSet(@PathVariable Long id, @RequestBody Card cardRequest) {
        if (!studySetRepository.existsById(id)) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Study set not found"));
        }

        cardRequest.setId(null); // Ensure a new card is created
        cardRequest.setSetId(id);

        Card savedCard = cardRepository.save(cardRequest);
        return ResponseEntity.status(HttpStatus.CREATED).body(savedCard);
    }

    // 3. PUT /api/cards/:id — Edit a card[cite: 1]
    @PutMapping("/cards/{id}")
    public ResponseEntity<?> updateCard(@PathVariable Long id, @RequestBody Card cardRequest) {
        Optional<Card> cardOpt = cardRepository.findById(id);
        if (cardOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Card not found"));
        }

        Card card = cardOpt.get();
        if (cardRequest.getQuestion() != null) card.setQuestion(cardRequest.getQuestion());
        if (cardRequest.getAnswer() != null) card.setAnswer(cardRequest.getAnswer());
        if (cardRequest.getPosition() != null) card.setPosition(cardRequest.getPosition());

        Card updatedCard = cardRepository.save(card);
        return ResponseEntity.ok(updatedCard);
    }

    // 4. DELETE /api/cards/:id — Delete a card[cite: 1]
    @DeleteMapping("/cards/{id}")
    public ResponseEntity<?> deleteCard(@PathVariable Long id) {
        if (!cardRepository.existsById(id)) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Card not found"));
        }

        cardRepository.deleteById(id);
        return ResponseEntity.ok(Map.of("status", "deleted"));
    }
}