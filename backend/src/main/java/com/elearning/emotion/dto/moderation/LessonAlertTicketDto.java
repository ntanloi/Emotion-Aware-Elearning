package com.elearning.emotion.dto.moderation;

import com.elearning.emotion.entity.ContentItemRevision;
import com.elearning.emotion.entity.Course;
import com.elearning.emotion.entity.LessonAlertTicket;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;

/**
 * DTO chi tiết vé cảnh báo điểm nghẽn bài giảng (ẩn danh hoàn toàn ID học viên).
 */
public record LessonAlertTicketDto(
        String id,
        String contentItemId,
        String lessonTitle,
        String courseId,
        String courseTitle,
        String courseQualityStatus,
        String courseQualityBadge,
        Boolean courseEnrollmentBlocked,
        String teacherId,
        String teacherName,
        String status,
        List<Map<String, Object>> segments,
        Integer primaryStartSec,
        Integer primaryEndSec,
        Double baselineConfusedRatio,
        Integer baselineAffectedStudents,
        Integer baselineTotalStudents,
        String baselineMediaId,
        String baselineVideoUrl,
        String baselineRevisionId,
        String moderatorComment,
        LocalDateTime verifiedAt,
        LocalDateTime deadlineAt,
        LocalDateTime graceUntil,
        Long daysRemaining,
        LocalDateTime fixSubmittedAt,
        String fixNote,
        String fixSupplementHtml,
        String fixMediaId,
        String fixVideoUrl,
        String fixRevisionId,
        Double remeasureConfusedRatio,
        Integer remeasureNewStudents,
        String remeasureNote,
        LocalDateTime resolvedAt,
        Boolean fastResponder,
        Integer escalationLevel,
        BigDecimal penaltyAmount,
        Boolean penaltyApplied,
        Boolean shadowModeCalculated,
        LocalDateTime penalizedAt,
        String appealReason,
        LocalDateTime appealedAt,
        String appealDecisionNote,
        LocalDateTime appealDecidedAt,
        LocalDateTime createdAt,
        List<RevisionSnapshotDto> revisions
) {
    public record RevisionSnapshotDto(
            String id,
            Integer versionNumber,
            String title,
            String videoMediaId,
            String videoUrl,
            String bodyHtml,
            String changeNote,
            LocalDateTime createdAt
    ) {
        public static RevisionSnapshotDto from(ContentItemRevision r) {
            return new RevisionSnapshotDto(
                    r.getId(),
                    r.getVersionNumber(),
                    r.getTitle(),
                    r.getVideoMedia() != null ? r.getVideoMedia().getId() : null,
                    r.getVideoMedia() != null ? r.getVideoMedia().getUrl() : null,
                    r.getBodyHtml(),
                    r.getChangeNote(),
                    r.getCreatedAt()
            );
        }
    }

    public static LessonAlertTicketDto from(
            LessonAlertTicket t,
            ObjectMapper mapper,
            List<ContentItemRevision> revisions) {
        List<Map<String, Object>> parsedSegments = List.of();
        if (t.getSegmentsJson() != null && !t.getSegmentsJson().isBlank()) {
            try {
                parsedSegments = mapper.readValue(t.getSegmentsJson(), new TypeReference<>() {});
            } catch (Exception ignored) {
            }
        }

        Long daysRemaining = null;
        if (t.getDeadlineAt() != null) {
            daysRemaining = ChronoUnit.DAYS.between(LocalDateTime.now(), t.getDeadlineAt());
        }

        Course c = t.getCourse();
        List<RevisionSnapshotDto> revDtos = revisions == null
                ? List.of()
                : revisions.stream().map(RevisionSnapshotDto::from).toList();

        return new LessonAlertTicketDto(
                t.getId(),
                t.getContentItem() != null ? t.getContentItem().getId() : null,
                t.getContentItem() != null ? t.getContentItem().getTitle() : null,
                c != null ? c.getId() : null,
                c != null ? c.getTitle() : null,
                c != null ? c.getQualityStatus() : "NORMAL",
                c != null ? c.getQualityBadge() : null,
                c != null ? Boolean.TRUE.equals(c.getEnrollmentBlocked()) : false,
                t.getTeacher() != null ? t.getTeacher().getId() : null,
                t.getTeacher() != null ? t.getTeacher().getFullName() : null,
                t.getStatus(),
                parsedSegments,
                t.getPrimaryStartSec(),
                t.getPrimaryEndSec(),
                t.getBaselineConfusedRatio() != null ? t.getBaselineConfusedRatio().doubleValue() : 0.0,
                t.getBaselineAffectedStudents(),
                t.getBaselineTotalStudents(),
                t.getBaselineMedia() != null ? t.getBaselineMedia().getId() : null,
                t.getBaselineMedia() != null ? t.getBaselineMedia().getUrl() : null,
                t.getBaselineRevisionId(),
                t.getModeratorComment(),
                t.getVerifiedAt(),
                t.getDeadlineAt(),
                t.getGraceUntil(),
                daysRemaining,
                t.getFixSubmittedAt(),
                t.getFixNote(),
                t.getFixSupplementHtml(),
                t.getFixMedia() != null ? t.getFixMedia().getId() : null,
                t.getFixMedia() != null ? t.getFixMedia().getUrl() : null,
                t.getFixRevisionId(),
                t.getRemeasureConfusedRatio() != null ? t.getRemeasureConfusedRatio().doubleValue() : null,
                t.getRemeasureNewStudents(),
                t.getRemeasureNote(),
                t.getResolvedAt(),
                Boolean.TRUE.equals(t.getFastResponder()),
                t.getEscalationLevel(),
                t.getPenaltyAmount(),
                Boolean.TRUE.equals(t.getPenaltyApplied()),
                Boolean.TRUE.equals(t.getShadowModeCalculated()),
                t.getPenalizedAt(),
                t.getAppealReason(),
                t.getAppealedAt(),
                t.getAppealDecisionNote(),
                t.getAppealDecidedAt(),
                t.getCreatedAt(),
                revDtos
        );
    }
}
