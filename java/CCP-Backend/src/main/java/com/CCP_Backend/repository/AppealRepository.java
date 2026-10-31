package com.CCP_Backend.repository;

import com.CCP_Backend.entity.Appeal;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface AppealRepository extends JpaRepository<Appeal, Long> {
    List<Appeal> findByUserId(Long userId);
}