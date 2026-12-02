package com.elearning.emotion.service;

import com.elearning.emotion.config.EmotionAlertProperties;
import com.elearning.emotion.config.PenaltyProperties;
import com.elearning.emotion.entity.LessonAlert;
import com.elearning.emotion.entity.LessonAlertTicket;
import com.elearning.emotion.repository.LessonAlertRepository;
import com.elearning.emotion.repository.LessonAlertTicketRepository;
import com.elearning.emotion.repository.SessionBucketStatsRepository;
import com.elearning.emotion.service.emotion.StudentEpisodeAnalyzer;
import com.elearning.emotion.service.realtime.RealtimePublisher;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.*;

/**
 * GĐ 3 (Lớp 3): Đo lại hiệu quả sau khi giảng viên nộp bản sửa bằng dữ liệu học viên mới,
 * tái dùng đúng thuật toán StudentEpisodeAnalyzer hiện có.
 * Đạt khi có >= 10 học viên mới xem và tỉ lệ bối rối < 0.30 hoặc giảm >= 50% so với ban đầu.
 * Nếu quá hạn mà chưa đủ 10 học viên mới: giữ để kiểm duyệt viên quyết định thủ công, không phạt tự động.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class LessonAlertRemeasureService {

    private final SessionBucketStatsRepository sessionBucketStatsRepository;
    private final LessonAlertTicketRepository ticketRepository;
    private final LessonAlertRepository lessonAlertRepository;
    private final StudentEpisodeAnalyzer studentEpisodeAnalyzer;
    private final EmotionAlertProperties alertProperties;
    private final PenaltyProperties penaltyProperties;
    private final TeacherPenaltyService teacherPenaltyService;
    private final NotificationService notificationService;
    private final RealtimePublisher realtimePublisher;
    private final ObjectMapper objectMapper;

    public record RemeasureOutcome(String status, int newStudentsCount, Double newConfusedRatio, String note) {}

    @Transactional
    public RemeasureOutcome evaluateFixSubmittedTicket(LessonAlertTicket ticket) {
        if (ticket == null || !"FIX_SUBMITTED".equalsIgnoreCase(ticket.getStatus()) || ticket.getFixSubmittedAt() == null) {
            return new RemeasureOutcome("SKIPPED", 0, null, "Ticket không ở trạng thái FIX_SUBMITTED");
        }

        String contentItemId = ticket.getContentItem().getId();
        String teacherId = ticket.getTeacher() != null ? ticket.getTeacher().getId() : null;
        LocalDateTime now = LocalDateTime.now();

        List<SessionBucketStatsRepository.StudentBucketRow> newRows =
                sessionBucketStatsRepository.findStudentBucketsAfterFix(
                        contentItemId,
                        ticket.getFixRevisionId(),
                        ticket.getFixSubmittedAt(),
                        teacherId
                );

        List<int[]> bucketRanges = extractBucketRanges(ticket);
        int warmupSec = alertProperties.getIgnoreWarmupSeconds();
        int minSamples = alertProperties.getMinValidSamplesPerBucket();

        // Đếm học viên mới khác nhau có đủ mẫu hợp lệ xem đúng phân đoạn đã báo
        Set<String> watchingNewStudents = new HashSet<>();
        for (var r : newRows) {
            if (r.getUserId() == null || r.getBucketIndex() == null) continue;
            long total = r.getTotal() != null ? r.getTotal() : 0L;
            long noFace = r.getNoFace() != null ? r.getNoFace() : 0L;
            long valid = total - noFace;
            if (r.getBucketIndex() * 10 < warmupSec || valid < minSamples) continue;

            if (isBucketInRanges(r.getBucketIndex(), bucketRanges)) {
                watchingNewStudents.add(r.getUserId());
            }
        }

        int newStudentCount = watchingNewStudents.size();
        int minRequired = penaltyProperties.getMinStudents();

        if (newStudentCount == 0) {
            ticket.setRemeasureNewStudents(0);
            ticket.setRemeasureConfusedRatio(null);
            if (ticket.getDeadlineAt() != null && now.isAfter(ticket.getDeadlineAt())) {
                ticket.setRemeasureNote("Đã hết hạn 90 ngày nhưng chưa có học viên mới xem bản sửa — chờ kiểm duyệt viên quyết định thủ công (không phạt thiếu dữ liệu).");
            } else {
                ticket.setRemeasureNote("Đang chờ học viên mới xem bản sửa (0/" + minRequired + ").");
            }
            ticketRepository.save(ticket);
            return new RemeasureOutcome(ticket.getStatus(), 0, null, ticket.getRemeasureNote());
        }

        // Tái dùng StudentEpisodeAnalyzer để đếm học viên mới gặp episode bối rối trong đoạn đó
        var episodes = studentEpisodeAnalyzer.analyze(newRows);
        Set<String> confusedNewStudents = new HashSet<>();
        for (var ep : episodes) {
            if (!watchingNewStudents.contains(ep.userId())) continue;
            if (ep.confused() >= ep.bored() && isEpisodeInRanges(ep.startBucket(), ep.endBucket(), bucketRanges)) {
                confusedNewStudents.add(ep.userId());
            }
        }

        double newConfusedRatio = Math.round(((double) confusedNewStudents.size() / newStudentCount) * 10000.0) / 10000.0;
        ticket.setRemeasureNewStudents(newStudentCount);
        ticket.setRemeasureConfusedRatio(BigDecimal.valueOf(newConfusedRatio).setScale(4, RoundingMode.HALF_UP));

        if (newStudentCount < minRequired) {
            if (ticket.getDeadlineAt() != null && now.isAfter(ticket.getDeadlineAt())) {
                ticket.setRemeasureNote(String.format(
                        "Hết hạn nhưng mới có %d/%d học viên mới (bối rối %.1f%%) — chờ kiểm duyệt viên quyết định thủ công, không phạt tự động.",
                        newStudentCount, minRequired, newConfusedRatio * 100.0));
                notifyModeratorsForManualDecision(ticket);
            } else {
                ticket.setRemeasureNote(String.format(
                        "Đã thu thập %d/%d học viên mới (bối rối tạm tính %.1f%%).",
                        newStudentCount, minRequired, newConfusedRatio * 100.0));
            }
            ticketRepository.save(ticket);
            publishRemeasureRealtime(ticket, "REMEASURED");
            return new RemeasureOutcome(ticket.getStatus(), newStudentCount, newConfusedRatio, ticket.getRemeasureNote());
        }

        double baselineRatio = ticket.getBaselineConfusedRatio() != null
                ? ticket.getBaselineConfusedRatio().doubleValue()
                : 0.0;
        boolean belowAbsoluteThreshold = newConfusedRatio < penaltyProperties.getReverifyMaxConfusedRatio();
        boolean reducedHalfOrMore = baselineRatio > 0
                && newConfusedRatio <= baselineRatio * (1.0 - penaltyProperties.getReverifyMinReductionRatio());

        if (belowAbsoluteThreshold || reducedHalfOrMore) {
            ticket.setStatus("RESOLVED");
            ticket.setResolvedAt(now);
            ticket.setRemeasureNote(String.format(
                    "Đạt chuẩn đo lại trên %d học viên mới: bối rối giảm từ %.1f%% xuống %.1f%%.",
                    newStudentCount, baselineRatio * 100.0, newConfusedRatio * 100.0));
            ticketRepository.save(ticket);

            closeLinkedAlerts(ticket.getId(), "RESOLVED");
            teacherPenaltyService.markFastResponderIfEligible(ticket);
            teacherPenaltyService.recomputeCourseQualityState(ticket.getCourse(), 1);

            if (ticket.getTeacher() != null) {
                notificationService.send(
                        ticket.getTeacher().getId(),
                        "Bản sửa bài giảng đã đạt chuẩn!",
                        String.format("Bài '%s' đo lại trên %d học viên mới đạt %.1f%% bối rối — Ticket đã được đóng.",
                                ticket.getContentItem().getTitle(), newStudentCount, newConfusedRatio * 100.0),
                        "TICKET_RESOLVED",
                        ticket.getId(),
                        "/dashboard/teacher?tab=emotions"
                );
            }
            publishRemeasureRealtime(ticket, "AUTO_RESOLVED");
            return new RemeasureOutcome("RESOLVED", newStudentCount, newConfusedRatio, ticket.getRemeasureNote());
        } else {
            ticket.setStatus("REOPENED");
            ticket.setRemeasureNote(String.format(
                    "Chưa đạt khi đo lại trên %d học viên mới: bối rối %.1f%% (ngưỡng < %.0f%% hoặc giảm >= 50%% từ %.1f%%).",
                    newStudentCount,
                    newConfusedRatio * 100.0,
                    penaltyProperties.getReverifyMaxConfusedRatio() * 100.0,
                    baselineRatio * 100.0));
            ticketRepository.save(ticket);

            if (ticket.getTeacher() != null) {
                notificationService.send(
                        ticket.getTeacher().getId(),
                        "Ticket bài giảng được mở lại",
                        String.format("Bản sửa bài '%s' vẫn có %.1f%% học viên bối rối (%d học viên mới). Vui lòng tiếp tục cải thiện.",
                                ticket.getContentItem().getTitle(), newConfusedRatio * 100.0, newStudentCount),
                        "TICKET_REOPENED",
                        ticket.getId(),
                        "/dashboard/teacher?tab=emotions"
                );
            }
            publishRemeasureRealtime(ticket, "AUTO_REOPENED");
            return new RemeasureOutcome("REOPENED", newStudentCount, newConfusedRatio, ticket.getRemeasureNote());
        }
    }

    private void notifyModeratorsForManualDecision(LessonAlertTicket ticket) {
        publishRemeasureRealtime(ticket, "NEEDS_MANUAL_DECISION");
    }

    private void publishRemeasureRealtime(LessonAlertTicket ticket, String action) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("ticketId", ticket.getId());
        payload.put("action", action);
        payload.put("status", ticket.getStatus());
        if (ticket.getContentItem() != null) {
            payload.put("contentItemId", ticket.getContentItem().getId());
            payload.put("lessonTitle", ticket.getContentItem().getTitle());
        }
        realtimePublisher.publishToModerationStaff("lesson-alert-ticket", payload);
        realtimePublisher.publishToModerationStaff("admin-stats", Map.of("reason", action, "ticketId", ticket.getId()));
        if (ticket.getTeacher() != null) {
            realtimePublisher.publishToUser(ticket.getTeacher().getId(), "lesson-alert-ticket", payload);
        }
    }

    private void closeLinkedAlerts(String ticketId, String status) {
        List<LessonAlert> linked = lessonAlertRepository.findAll().stream()
                .filter(a -> ticketId.equals(a.getTicketId()))
                .toList();
        for (LessonAlert alert : linked) {
            alert.setStatus(status);
        }
        if (!linked.isEmpty()) {
            lessonAlertRepository.saveAll(linked);
        }
    }

    private List<int[]> extractBucketRanges(LessonAlertTicket ticket) {
        List<int[]> ranges = new ArrayList<>();
        if (ticket.getSegmentsJson() != null && !ticket.getSegmentsJson().isBlank()) {
            try {
                List<Map<String, Object>> segs = objectMapper.readValue(ticket.getSegmentsJson(), new TypeReference<>() {});
                for (Map<String, Object> seg : segs) {
                    int s = seg.get("startSec") instanceof Number n1 ? n1.intValue() : 0;
                    int e = seg.get("endSec") instanceof Number n2 ? n2.intValue() : 30;
                    int sb = Math.max(0, s / 10);
                    int eb = Math.max(sb, (e - 1) / 10);
                    ranges.add(new int[]{sb, eb});
                }
            } catch (Exception ignored) {
            }
        }
        if (ranges.isEmpty()) {
            int sb = Math.max(0, (ticket.getPrimaryStartSec() != null ? ticket.getPrimaryStartSec() : 0) / 10);
            int eb = Math.max(sb, ((ticket.getPrimaryEndSec() != null ? ticket.getPrimaryEndSec() : 30) - 1) / 10);
            ranges.add(new int[]{sb, eb});
        }
        return ranges;
    }

    private boolean isBucketInRanges(int bucketIndex, List<int[]> ranges) {
        for (int[] r : ranges) {
            if (bucketIndex >= r[0] && bucketIndex <= r[1]) return true;
        }
        return false;
    }

    private boolean isEpisodeInRanges(int startBucket, int endBucket, List<int[]> ranges) {
        for (int[] r : ranges) {
            if (startBucket <= r[1] && endBucket >= r[0]) return true;
        }
        return false;
    }
}
