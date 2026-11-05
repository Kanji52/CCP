package com.CCP_Backend.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "set_saves")
@IdClass(SetSaveId.class)
public class SetSave {

    @Id
    @Column(name = "user_id")
    private Long userId;

    @Id
    @Column(name = "set_id")
    private Long setId;

    @Column(name = "saved_at")
    private LocalDateTime savedAt = LocalDateTime.now();

    public SetSave() {}

    public SetSave(Long userId, Long setId) {
        this.userId = userId;
        this.setId = setId;
    }

    // Getters and Setters
    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }

    public Long getSetId() { return setId; }
    public void setSetId(Long setId) { this.setId = setId; }

    public LocalDateTime getSavedAt() { return savedAt; }
    public void setSavedAt(LocalDateTime savedAt) { this.savedAt = savedAt; }
}