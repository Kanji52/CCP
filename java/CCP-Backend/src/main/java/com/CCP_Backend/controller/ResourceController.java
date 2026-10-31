package com.CCP_Backend.controller;

import com.CCP_Backend.entity.Appeal;
import com.CCP_Backend.repository.AppealRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class ResourceController {

    private final AppealRepository appealRepository;

    public ResourceController(AppealRepository appealRepository) {
        this.appealRepository = appealRepository;
    }

    // Student Endpoint: Submit an Appeal
    // POST /api/appeals
    @PostMapping("/appeals")
    public ResponseEntity<?> submitAppeal(@RequestBody Appeal appealRequest) {
        appealRequest.setId(null);
        appealRequest.setStatus("PENDING");
        
        Appeal savedAppeal = appealRepository.save(appealRequest);
        return ResponseEntity.status(HttpStatus.CREATED).body(savedAppeal);
    }
}