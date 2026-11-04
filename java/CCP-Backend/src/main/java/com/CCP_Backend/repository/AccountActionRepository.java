package com.CCP_Backend.repository;

import com.CCP_Backend.entity.AccountAction;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface AccountActionRepository extends JpaRepository<AccountAction, Long> {
    List<AccountAction> findByUserId(Long userId);
}