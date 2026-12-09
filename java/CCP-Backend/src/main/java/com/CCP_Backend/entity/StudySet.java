package com.CCP_Backend.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "study_sets")
public class StudySet {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "owner_id", nullable = false)
    private Long ownerId;

    @Column(name = "course_id", nullable = false)
    private Long courseId;

    @Column(nullable = false)
    private String title;

    private String color;

    @Column(name = "is_public")
    private Boolean isPublic = true;

    /** v2.7.0 — an admin can hide a set from students without destroying the author's work. */
    @Column(name = "hidden")
    private Boolean hidden = false;

    /** v2.7.0 — the host's saved Live Quiz settings for this set, stored as JSON.
     *  Null means "use the standard settings". Written by PUT /api/sets/{id}. */
    @Column(name = "quiz_cfg", columnDefinition = "TEXT")
    private String quizCfg;

    @Column(name = "created_at", insertable = false, updatable = false)
    private LocalDateTime createdAt;

    // Getters and Setters
    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Long getOwnerId() { return ownerId; }
    public void setOwnerId(Long ownerId) { this.ownerId = ownerId; }
    public Long getCourseId() { return courseId; }
    public void setCourseId(Long courseId) { this.courseId = courseId; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getColor() { return color; }
    public void setColor(String color) { this.color = color; }
    public Boolean getIsPublic() { return isPublic; }
    public void setIsPublic(Boolean isPublic) { this.isPublic = isPublic; }
    public Boolean getHidden() { return hidden != null && hidden; }
    public void setHidden(Boolean hidden) { this.hidden = hidden; }
    public String getQuizCfg() { return quizCfg; }
    public void setQuizCfg(String quizCfg) { this.quizCfg = quizCfg; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}