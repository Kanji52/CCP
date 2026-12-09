package com.CCP_Backend.repository;

import com.CCP_Backend.entity.SetSave;
import com.CCP_Backend.entity.SetSaveId;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface SetSaveRepository extends JpaRepository<SetSave, SetSaveId> {
    List<SetSave> findByUserId(Long userId);
    void deleteByUserIdAndSetId(Long userId, Long setId);

    // v2.7.0 — and everyone who saved it
    void deleteBySetId(Long setId);
}