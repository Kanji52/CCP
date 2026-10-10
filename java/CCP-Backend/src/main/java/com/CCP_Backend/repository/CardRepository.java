package com.CCP_Backend.repository;

import com.CCP_Backend.entity.Card;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface CardRepository extends JpaRepository<Card, Long> {
    List<Card> findBySetIdOrderByPositionAsc(Long setId);
}