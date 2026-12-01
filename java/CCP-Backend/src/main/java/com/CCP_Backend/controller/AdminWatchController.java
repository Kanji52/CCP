package com.CCP_Backend.controller;

import com.CCP_Backend.entity.AdminSetting;
import com.CCP_Backend.entity.RecordingView;
import com.CCP_Backend.entity.RoomSession;
import com.CCP_Backend.repository.AdminSettingRepository;
import com.CCP_Backend.repository.RecordingViewRepository;
import com.CCP_Backend.repository.RoomSessionRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/admin")
public class AdminWatchController {

    private final RoomSessionRepository sessionRepository;
    private final AdminSettingRepository settingRepository;
    private final RecordingViewRepository recordingViewRepository;

    public AdminWatchController(RoomSessionRepository sessionRepository, 
                                AdminSettingRepository settingRepository, 
                                RecordingViewRepository recordingViewRepository) {
        this.sessionRepository = sessionRepository;
        this.settingRepository = settingRepository;
        this.recordingViewRepository = recordingViewRepository;
    }

    // 1. Get rooms with live sessions and recordings (`GET /api/admin/rooms`)[cite: 1]
    @GetMapping("/rooms")
    public ResponseEntity<List<RoomSession>> getAllRecordings() {
        return ResponseEntity.ok(sessionRepository.findAll());
    }

    // 2. Keep or unkeep a recording (`PUT /api/admin/recordings/:sid`)[cite: 1]
    @PutMapping("/recordings/{sid}")
    public ResponseEntity<?> updateRecordingKeepStatus(@PathVariable Long sid, @RequestBody Map<String, Boolean> request) {
        Optional<RoomSession> sessionOpt = sessionRepository.findById(sid);
        if (sessionOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Recording session not found"));
        }
        RoomSession session = sessionOpt.get();
        boolean keep = request.getOrDefault("keep", false);
        
        if (keep) {
            session.setKeptAt(java.time.LocalDateTime.now());
        } else {
            session.setKeptAt(null);
            session.setKeptBy(null);
        }
        sessionRepository.save(session);
        return ResponseEntity.ok(Map.of("message", "Recording keep status updated", "keep", keep));
    }

    // 3. Recording retention settings (`GET / PUT /api/admin/settings`)[cite: 1]
    @GetMapping("/settings")
    public ResponseEntity<?> getAdminSettings() {
        return ResponseEntity.ok(settingRepository.findAll());
    }

    @PutMapping("/settings")
    public ResponseEntity<?> updateAdminSetting(@RequestBody AdminSetting setting) {
        AdminSetting saved = settingRepository.save(setting);
        return ResponseEntity.ok(saved);
    }

    // 4. Log admin recording view for accountability (`recording_views`)[cite: 1, 2]
    @PostMapping("/recordings/{sid}/view")
    public ResponseEntity<?> logRecordingView(@PathVariable Long sid, @RequestParam Long adminId) {
        RecordingView view = new RecordingView();
        view.setAdminId(adminId);
        view.setSessionId(sid);
        recordingViewRepository.save(view);
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("message", "Recording view logged successfully"));
    }
}