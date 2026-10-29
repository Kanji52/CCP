package com.CCP_Backend.controller;

import com.CCP_Backend.entity.Course;
import com.CCP_Backend.entity.StudySet;
import com.CCP_Backend.repository.CourseRepository;
import com.CCP_Backend.repository.StudySetRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
public class CourseAndSetController {

    private final CourseRepository courseRepository;
    private final StudySetRepository studySetRepository;

    public CourseAndSetController(CourseRepository courseRepository, StudySetRepository studySetRepository) {
        this.courseRepository = courseRepository;
        this.studySetRepository = studySetRepository;
    }

    // GET /api/courses
    @GetMapping("/courses")
    public ResponseEntity<List<Course>> getCourses() {
        return ResponseEntity.ok(courseRepository.findAll());
    }

    // GET /api/sets (lists study sets)
    @GetMapping("/sets")
    public ResponseEntity<List<StudySet>> getStudySets(@RequestParam(required = false) Long ownerId) {
        if (ownerId != null) {
            return ResponseEntity.ok(studySetRepository.findByOwnerId(ownerId));
        }
        return ResponseEntity.ok(studySetRepository.findAll());
    }

    // POST /api/sets (create a set)
    @PostMapping("/sets")
    public ResponseEntity<StudySet> createStudySet(@RequestBody StudySet studySet) {
        StudySet savedSet = studySetRepository.save(studySet);
        return ResponseEntity.status(201).body(savedSet);
    }
}