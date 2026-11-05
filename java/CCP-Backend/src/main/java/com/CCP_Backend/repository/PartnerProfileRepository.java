package com.CCP_Backend.repository;

import com.CCP_Backend.entity.PartnerProfile;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface PartnerProfileRepository extends JpaRepository<PartnerProfile, Long> {
    List<PartnerProfile> findByCourseIdAndIsActive(Long courseId, Boolean isActive);
    List<PartnerProfile> findByGoalAndIsActive(String goal, Boolean isActive);
    List<PartnerProfile> findByCourseIdAndGoalAndIsActive(Long courseId, String goal, Boolean isActive);
    List<PartnerProfile> findByIsActive(Boolean isActive);
}