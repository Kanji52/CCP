package com.CCP_Backend.repository;

import com.CCP_Backend.entity.SetRating;
import com.CCP_Backend.entity.SetRatingId;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SetRatingRepository extends JpaRepository<SetRating, SetRatingId> {

    // v2.7.0 — and its ratings
    void deleteBySetId(Long setId);
}