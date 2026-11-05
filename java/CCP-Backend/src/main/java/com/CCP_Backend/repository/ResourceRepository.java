package com.CCP_Backend.repository;

import com.CCP_Backend.entity.Resource;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ResourceRepository extends JpaRepository<Resource, Long> {
    List<Resource> findByCourseId(Long courseId);
    List<Resource> findByKind(String kind);
    List<Resource> findByCourseIdAndKind(Long courseId, String kind);
}