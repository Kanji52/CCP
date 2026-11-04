package com.CCP_Backend.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "set_ratings")
@IdClass(SetRatingId.class)
public class SetRating {

    @Id
    @Column(name = "user_id")
    private Long userId;

    @Id
    @Column(name = "set_id")
    private Long setId;

    @Column(nullable = false)
    private Integer rating; // 1 to 5

    public SetRating() {}

    // Getters and Setters
    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }

    public Long getSetId() { return setId; }
    public void setSetId(Long setId) { this.setId = setId; }

    public Integer getRating() { return rating; }
    public void setRating(Integer rating) { this.rating = rating; }
}