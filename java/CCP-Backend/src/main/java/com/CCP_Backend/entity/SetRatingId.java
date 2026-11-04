package com.CCP_Backend.entity;

import java.io.Serializable;
import java.util.Objects;

public class SetRatingId implements Serializable {
    private Long userId;
    private Long setId;

    public SetRatingId() {}

    public SetRatingId(Long userId, Long setId) {
        this.userId = userId;
        this.setId = setId;
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (o == null || getClass() != o.getClass()) return false;
        SetRatingId that = (SetRatingId) o;
        return Objects.equals(userId, that.userId) && Objects.equals(setId, that.setId);
    }

    @Override
    public int hashCode() {
        return Objects.hash(userId, setId);
    }
}