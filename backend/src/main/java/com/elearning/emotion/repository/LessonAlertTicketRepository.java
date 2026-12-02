package com.elearning.emotion.repository;

import com.elearning.emotion.entity.LessonAlertTicket;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface LessonAlertTicketRepository extends JpaRepository<LessonAlertTicket, String> {

    Optional<LessonAlertTicket> findFirstByContentItemIdAndStatusInOrderByCreatedAtDesc(
            String contentItemId, Collection<String> statuses);

    List<LessonAlertTicket> findAllByOrderByCreatedAtDesc();

    List<LessonAlertTicket> findByStatusOrderByCreatedAtDesc(String status);

    List<LessonAlertTicket> findByTeacherIdOrderByCreatedAtDesc(String teacherId);

    List<LessonAlertTicket> findByTeacherIdAndStatusInOrderByDeadlineAtAsc(
            String teacherId, Collection<String> statuses);

    List<LessonAlertTicket> findByStatusIn(Collection<String> statuses);

    long countByStatusIn(Collection<String> statuses);

    @Query("""
        SELECT COUNT(t) FROM LessonAlertTicket t
        WHERE t.course.id = :courseId
          AND t.status IN ('OVERDUE', 'PENALIZED', 'APPEAL_REJECTED')
        """)
    long countOverdueOrPenalizedByCourseId(@Param("courseId") String courseId);

    @Query("""
        SELECT COUNT(t) FROM LessonAlertTicket t
        WHERE t.course.id = :courseId
          AND t.status IN ('PENDING_REVIEW', 'ASSIGNED', 'FIX_SUBMITTED', 'REOPENED', 'OVERDUE', 'APPEALED')
        """)
    long countUnresolvedTicketsByCourseId(@Param("courseId") String courseId);
}
