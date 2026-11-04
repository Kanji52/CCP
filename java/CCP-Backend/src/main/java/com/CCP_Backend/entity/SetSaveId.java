package com.CCP_Backend.entity;

import java.io.Serializable;
import java.util.Objects;

public class SetSaveId implements Serializable {
    private Long userId;
    private Long setId;

    public SetSaveId() {}

    public SetSaveId(Long userId, Long setId) {
        this.userId = userId;
        this.setId = setId;
    }

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (o == null || getClass() != o.getClass()) return false;
        SetSaveId setSaveId = (SetSaveId) o;
        return Objects.equals(userId, setSaveId.userId) && Objects.equals(setId, setSaveId.setId);
    }

    @Override
    public int hashCode() {
        return Objects.hash(userId, setId);
    }
}