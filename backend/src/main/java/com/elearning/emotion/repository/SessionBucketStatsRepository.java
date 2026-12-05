package com.elearning.emotion.repository;

import com.elearning.emotion.entity.SessionBucketStats;
import com.elearning.emotion.entity.SessionBucketStatsId;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;

public interface SessionBucketStatsRepository extends JpaRepository<SessionBucketStats, SessionBucketStatsId> {

    public interface BucketAggProjection {
        Integer getBucketIndex();
        Long getStudentCount();
        Long getTotalSamples();
        Long getConfusedCount();
        Long getBoredCount();
        Long getEngagedCount();
        Long getInterestedCount();
        Long getNeutralCount();
        Long getNoFaceCount();
    }

    public interface SessionTotalsProjection {
        Long getTotal();
        Long getEngaged();
        Long getInterested();
        Long getNeutral();
        Long getConfused();
        Long getBored();
        Long getNoFace();
    }

    public interface LessonFocusTotalsProjection {
        String getContentItemId();
        Long getTotal();
        Long getEngaged();
        Long getInterested();
        Long getNoFace();
    }

    public interface StudentBucketRow {
        String getUserId();
        Integer getBucketIndex();
        Long getTotal();
        Long getConfused();
        Long getBored();
        Long getNoFace();
    }

    @Query(value = """
        SELECT sbs.user_id AS userId, sbs.bucket_index AS bucketIndex,
               SUM(sbs.n_total) AS total, SUM(sbs.n_confused) AS confused,
               SUM(sbs.n_bored) AS bored, SUM(sbs.n_noface) AS noFace
        FROM session_bucket_stats sbs
        JOIN content_items c ON sbs.content_item_id = c.id
        JOIN courses co ON c.course_id = co.id
        WHERE sbs.content_item_id = :contentItemId
          AND (co.teacher_id IS NULL OR sbs.user_id <> co.teacher_id)
        GROUP BY sbs.user_id, sbs.bucket_index
        ORDER BY sbs.user_id, sbs.bucket_index
        """, nativeQuery = true)
    List<StudentBucketRow> findStudentBuckets(@Param("contentItemId") String contentItemId);

    /**
     * Lấy bucket theo từng học viên từ bản sửa mới (theo revision_id hoặc từ thời điểm fixSubmittedAt),
     * loại trừ giảng viên sở hữu khóa học để đo lại công bằng trên học viên mới.
     */
    @Query(value = """
        SELECT sbs.user_id AS userId, sbs.bucket_index AS bucketIndex,
               SUM(sbs.n_total) AS total, SUM(sbs.n_confused) AS confused,
               SUM(sbs.n_bored) AS bored, SUM(sbs.n_noface) AS noFace
        FROM session_bucket_stats sbs
        JOIN learning_sessions ls ON ls.id = sbs.learning_session_id
        WHERE sbs.content_item_id = :contentItemId
          AND (:teacherId IS NULL OR sbs.user_id <> :teacherId)
          AND (
                (:fixRevisionId IS NOT NULL AND ls.revision_id = :fixRevisionId)
                OR ls.start_time >= :fixSubmittedAt
          )
        GROUP BY sbs.user_id, sbs.bucket_index
        ORDER BY sbs.user_id, sbs.bucket_index
        """, nativeQuery = true)
    List<StudentBucketRow> findStudentBucketsAfterFix(
            @Param("contentItemId") String contentItemId,
            @Param("fixRevisionId") String fixRevisionId,
            @Param("fixSubmittedAt") LocalDateTime fixSubmittedAt,
            @Param("teacherId") String teacherId
    );

    @Query(value = """
        SELECT s.bucket_index AS bucketIndex,
               COUNT(DISTINCT s.user_id) AS studentCount,
               SUM(s.n_total) AS totalSamples,
               SUM(s.n_confused) AS confusedCount,
               SUM(s.n_bored) AS boredCount,
               SUM(s.n_engaged) AS engagedCount,
               SUM(s.n_interested) AS interestedCount,
               SUM(s.n_neutral) AS neutralCount,
               SUM(s.n_noface) AS noFaceCount
        FROM session_bucket_stats s
        JOIN content_items c ON s.content_item_id = c.id
        JOIN courses co ON c.course_id = co.id
        WHERE s.content_item_id = :contentItemId
          AND (co.teacher_id IS NULL OR s.user_id <> co.teacher_id)
        GROUP BY s.bucket_index
        ORDER BY s.bucket_index ASC
        """, nativeQuery = true)
    List<BucketAggProjection> aggregateByContentItemId(@Param("contentItemId") String contentItemId);

    @Query(value = """
        SELECT bucket_index AS bucketIndex,
               1 AS studentCount,
               SUM(n_total) AS totalSamples,
               SUM(n_confused) AS confusedCount,
               SUM(n_bored) AS boredCount,
               SUM(n_engaged) AS engagedCount,
               SUM(n_interested) AS interestedCount,
               SUM(n_neutral) AS neutralCount,
               SUM(n_noface) AS noFaceCount
        FROM session_bucket_stats
        WHERE user_id = :userId AND content_item_id = :contentItemId
        GROUP BY bucket_index
        ORDER BY bucket_index ASC
        """, nativeQuery = true)
    List<BucketAggProjection> aggregateByUserIdAndContentItemId(@Param("userId") String userId, @Param("contentItemId") String contentItemId);

    @Query(value = """
        SELECT bucket_index AS bucketIndex,
               1 AS studentCount,
               SUM(n_total) AS totalSamples,
               SUM(n_confused) AS confusedCount,
               SUM(n_bored) AS boredCount,
               SUM(n_engaged) AS engagedCount,
               SUM(n_interested) AS interestedCount,
               SUM(n_neutral) AS neutralCount,
               SUM(n_noface) AS noFaceCount
        FROM session_bucket_stats
        WHERE session_id = :sessionId
        GROUP BY bucket_index
        ORDER BY bucket_index ASC
        """, nativeQuery = true)
    List<BucketAggProjection> aggregateBySessionId(@Param("sessionId") String sessionId);

    @Query(value = """
        SELECT bucket_index AS bucketIndex,
               1 AS studentCount,
               SUM(n_total) AS totalSamples,
               SUM(n_confused) AS confusedCount,
               SUM(n_bored) AS boredCount,
               SUM(n_engaged) AS engagedCount,
               SUM(n_interested) AS interestedCount,
               SUM(n_neutral) AS neutralCount,
               SUM(n_noface) AS noFaceCount
        FROM session_bucket_stats
        WHERE session_id IN (:sessionIds)
        GROUP BY bucket_index
        ORDER BY bucket_index ASC
        """, nativeQuery = true)
    List<BucketAggProjection> aggregateBySessionIdIn(@Param("sessionIds") List<String> sessionIds);

    @Query(value = """
        SELECT COALESCE(SUM(n_total), 0) AS total,
               COALESCE(SUM(n_engaged), 0) AS engaged,
               COALESCE(SUM(n_interested), 0) AS interested,
               COALESCE(SUM(n_neutral), 0) AS neutral,
               COALESCE(SUM(n_confused), 0) AS confused,
               COALESCE(SUM(n_bored), 0) AS bored,
               COALESCE(SUM(n_noface), 0) AS noFace
        FROM session_bucket_stats
        WHERE session_id = :sessionId
        """, nativeQuery = true)
    SessionTotalsProjection getTotalsBySessionId(@Param("sessionId") String sessionId);

    @Query(value = """
        SELECT COALESCE(SUM(s.n_total), 0) AS total,
               COALESCE(SUM(s.n_engaged), 0) AS engaged,
               COALESCE(SUM(s.n_interested), 0) AS interested,
               COALESCE(SUM(s.n_neutral), 0) AS neutral,
               COALESCE(SUM(s.n_confused), 0) AS confused,
               COALESCE(SUM(s.n_bored), 0) AS bored,
               COALESCE(SUM(s.n_noface), 0) AS noFace
        FROM session_bucket_stats s
        JOIN content_items c ON s.content_item_id = c.id
        JOIN courses co ON c.course_id = co.id
        WHERE co.teacher_id = :teacherId
          AND s.user_id <> co.teacher_id
        """, nativeQuery = true)
    SessionTotalsProjection getTotalsByTeacherId(@Param("teacherId") String teacherId);

    /** Tổng mẫu cảm xúc theo từng bài giảng video của giảng viên (dùng tính điểm tập trung TB cho bảng Dashboard) */
    @Query(value = """
        SELECT s.content_item_id AS contentItemId,
               COALESCE(SUM(s.n_total), 0) AS total,
               COALESCE(SUM(s.n_engaged), 0) AS engaged,
               COALESCE(SUM(s.n_interested), 0) AS interested,
               COALESCE(SUM(s.n_noface), 0) AS noFace
        FROM session_bucket_stats s
        JOIN content_items c ON s.content_item_id = c.id
        JOIN courses co ON c.course_id = co.id
        WHERE co.teacher_id = :teacherId
          AND s.user_id <> co.teacher_id
        GROUP BY s.content_item_id
        """, nativeQuery = true)
    List<LessonFocusTotalsProjection> getFocusTotalsByLessonForTeacher(@Param("teacherId") String teacherId);

    long countByUserId(String userId);

    @org.springframework.data.jpa.repository.Modifying(clearAutomatically = true)
    @Query("DELETE FROM SessionBucketStats s WHERE s.userId = :userId")
    int deleteByUserId(@Param("userId") String userId);
}