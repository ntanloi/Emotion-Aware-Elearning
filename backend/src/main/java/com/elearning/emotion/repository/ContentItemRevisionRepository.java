package com.elearning.emotion.repository;

import com.elearning.emotion.entity.ContentItemRevision;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ContentItemRevisionRepository extends JpaRepository<ContentItemRevision, String> {

    List<ContentItemRevision> findByContentItemIdOrderByVersionNumberDesc(String contentItemId);

    Optional<ContentItemRevision> findFirstByContentItemIdOrderByVersionNumberDesc(String contentItemId);
}
