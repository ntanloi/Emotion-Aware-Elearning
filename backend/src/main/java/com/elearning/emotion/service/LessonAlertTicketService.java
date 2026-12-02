package com.elearning.emotion.service;

import com.elearning.emotion.config.PenaltyProperties;
import com.elearning.emotion.dto.VideoEmotionTimelineDto;
import com.elearning.emotion.dto.moderation.LessonAlertTicketDto;
import com.elearning.emotion.dto.moderation.SubmitLessonFixRequest;
import com.elearning.emotion.entity.*;
import com.elearning.emotion.repository.*;
import com.elearning.emotion.service.realtime.RealtimePublisher;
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
 * GĐ 1 & GĐ 2: Quản lý vòng đời ticket cảnh báo điểm nghẽn bài giảng:
 * Phát hiện (HIGH + CONFUSED + >= 10 học viên, gom các đoạn cùng bài) -> Kiểm duyệt viên xác minh ->
 * Hạn 90 ngày -> Giảng viên nộp bản sửa (3 lớp) -> Đo lại -> Kháng nghị.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class LessonAlertTicketService {

    private static final List<String> UNRESOLVED_TICKET_STATUSES = List.of(
            "PENDING_REVIEW", "ASSIGNED", "FIX_SUBMITTED", "REOPENED", "OVERDUE", "APPEALED"
    );

    private final LessonAlertTicketRepository ticketRepository;
    private final LessonAlertRepository lessonAlertRepository;
    private final ContentItemRepository contentItemRepository;
    private final ContentItemRevisionRepository revisionRepository;
    private final MediaAssetRepository mediaAssetRepository;
    private final UserRepository userRepository;
    private final ContentRevisionService contentRevisionService;
    private final HtmlSanitizerService htmlSanitizerService;
    private final TeacherDashboardService teacherDashboardService;
    private final LessonAlertRemeasureService remeasureService;
    private final TeacherPenaltyService teacherPenaltyService;
    private final PenaltyProperties penaltyProperties;
    private final NotificationService notificationService;
    private final AuditService auditService;
    private final RealtimePublisher realtimePublisher;
    private final ObjectMapper objectMapper;

    /**
     * Đồng bộ/gom các đoạn HIGH + CONFUSED + >= minStudents (10) của 1 bài giảng vào 1 ticket duy nhất đang mở.
     */
    @Transactional
    public void syncTicketsForLesson(ContentItem item) {
        if (item == null || item.getCourse() == null || item.getCourse().getTeacher() == null) return;
        int minTicketStudents = penaltyProperties.getMinStudents();

        List<LessonAlert> eligibleAlerts = lessonAlertRepository
                .findByContentItemIdAndStatusIn(item.getId(), List.of("OPEN", "ACKED"))
                .stream()
                .filter(a -> "HIGH".equalsIgnoreCase(a.getSeverity())
                        && "CONFUSED".equalsIgnoreCase(a.getDominantState())
                        && (a.getNStudents() != null ? a.getNStudents() : 0) >= minTicketStudents)
                .sorted(Comparator.comparingInt(a -> a.getStartSec() != null ? a.getStartSec() : 0))
                .toList();

        if (eligibleAlerts.isEmpty()) {
            return;
        }

        List<Map<String, Object>> segmentsPayload = new ArrayList<>();
        double worstRatio = 0.0;
        int worstAffected = 0;
        int worstTotal = 0;
        int primaryStart = eligibleAlerts.get(0).getStartSec() != null ? eligibleAlerts.get(0).getStartSec() : 0;
        int primaryEnd = eligibleAlerts.get(0).getEndSec() != null ? eligibleAlerts.get(0).getEndSec() : 30;

        for (LessonAlert a : eligibleAlerts) {
            double r = a.getNegativeRatio() != null ? a.getNegativeRatio().doubleValue() : 0.0;
            int total = a.getNStudents() != null ? a.getNStudents() : 0;
            int affected = a.getAffectedStudents() != null ? a.getAffectedStudents() : 0;
            if (r > worstRatio) {
                worstRatio = r;
                worstAffected = affected;
                worstTotal = total;
                primaryStart = a.getStartSec() != null ? a.getStartSec() : 0;
                primaryEnd = a.getEndSec() != null ? a.getEndSec() : 30;
            }
            Map<String, Object> seg = new LinkedHashMap<>();
            seg.put("alertId", a.getId());
            seg.put("startSec", a.getStartSec());
            seg.put("endSec", a.getEndSec());
            seg.put("confusedRatio", r);
            seg.put("affectedStudents", affected);
            seg.put("totalStudents", total);
            seg.put("dominantState", a.getDominantState());
            seg.put("severity", a.getSeverity());
            segmentsPayload.add(seg);
        }

        String segmentsJson;
        try {
            segmentsJson = objectMapper.writeValueAsString(segmentsPayload);
        } catch (Exception ex) {
            segmentsJson = "[]";
        }

        LessonAlertTicket existing = ticketRepository
                .findFirstByContentItemIdAndStatusInOrderByCreatedAtDesc(item.getId(), UNRESOLVED_TICKET_STATUSES)
                .orElse(null);

        if (existing != null) {
            existing.setSegmentsJson(segmentsJson);
            existing.setPrimaryStartSec(primaryStart);
            existing.setPrimaryEndSec(primaryEnd);
            if ("PENDING_REVIEW".equalsIgnoreCase(existing.getStatus())) {
                existing.setBaselineConfusedRatio(BigDecimal.valueOf(worstRatio).setScale(4, RoundingMode.HALF_UP));
                existing.setBaselineAffectedStudents(worstAffected);
                existing.setBaselineTotalStudents(worstTotal);
            }
            ticketRepository.save(existing);
            attachTicketToAlerts(eligibleAlerts, existing.getId());
            publishTicketRealtime(existing, "UPDATED");
            return;
        }

        // Chỉ mở ticket mới nếu có ít nhất 1 alert chưa từng bị đánh dấu thuộc ticket FALSE_POSITIVE trước đó
        boolean hasNewUnassignedAlert = eligibleAlerts.stream().anyMatch(a -> a.getTicketId() == null);
        if (!hasNewUnassignedAlert) {
            return;
        }

        ContentItemRevision baselineRev = contentRevisionService.ensureBaselineRevision(
                item, item.getCourse().getTeacher().getId());

        LessonAlertTicket created = ticketRepository.save(LessonAlertTicket.builder()
                .contentItem(item)
                .course(item.getCourse())
                .teacher(item.getCourse().getTeacher())
                .status("PENDING_REVIEW")
                .segmentsJson(segmentsJson)
                .primaryStartSec(primaryStart)
                .primaryEndSec(primaryEnd)
                .baselineConfusedRatio(BigDecimal.valueOf(worstRatio).setScale(4, RoundingMode.HALF_UP))
                .baselineAffectedStudents(worstAffected)
                .baselineTotalStudents(worstTotal)
                .baselineMedia(item.getVideoMedia())
                .baselineRevisionId(baselineRev != null ? baselineRev.getId() : item.getCurrentRevisionId())
                .build());

        attachTicketToAlerts(eligibleAlerts, created.getId());
        publishTicketRealtime(created, "CREATED");
        notifyModerators(
                "Ticket điểm nghẽn cảm xúc mới",
                String.format("Bài '%s' vừa phát sinh ticket cần kiểm duyệt viên xác minh.", item.getTitle()),
                "TICKET_CREATED",
                created.getId()
        );
    }

    private void attachTicketToAlerts(List<LessonAlert> alerts, String ticketId) {
        boolean dirty = false;
        for (LessonAlert a : alerts) {
            if (!ticketId.equals(a.getTicketId())) {
                a.setTicketId(ticketId);
                dirty = true;
            }
        }
        if (dirty) {
            lessonAlertRepository.saveAll(alerts);
        }
    }

    // =========================================================================
    // LUỒNG KIỂM DUYỆT VIÊN (MODERATOR) — GĐ 1 & 3 & 4 & 5
    // =========================================================================

    @Transactional(readOnly = true)
    public List<LessonAlertTicketDto> listForModerator(String status) {
        List<LessonAlertTicket> tickets = (status != null && !status.isBlank() && !"ALL".equalsIgnoreCase(status))
                ? ticketRepository.findByStatusOrderByCreatedAtDesc(status.trim().toUpperCase())
                : ticketRepository.findAllByOrderByCreatedAtDesc();

        return tickets.stream().map(this::toDto).toList();
    }

    @Transactional
    public LessonAlertTicketDto getDetailForModerator(String moderatorId, String ticketId) {
        LessonAlertTicket ticket = getTicketOrThrow(ticketId);
        User moderator = userRepository.findById(moderatorId).orElse(null);

        auditService.log(moderator, "VIEW_LESSON_ALERT_TICKET", "LESSON_ALERT_TICKET", ticketId,
                String.format("{\"contentItemId\":\"%s\",\"courseId\":\"%s\",\"privacyMode\":\"AGGREGATED_ONLY\"}",
                        ticket.getContentItem().getId(), ticket.getCourse().getId()));
        return toDto(ticket);
    }

    @Transactional
    public VideoEmotionTimelineDto getTimelineForModerator(String moderatorId, String ticketId) {
        LessonAlertTicket ticket = getTicketOrThrow(ticketId);
        User moderator = userRepository.findById(moderatorId).orElse(null);
        ContentItem item = ticket.getContentItem();
        String ownerTeacherId = ticket.getTeacher() != null ? ticket.getTeacher().getId() : null;

        auditService.log(moderator, "VIEW_LESSON_EMOTION_TIMELINE", "LESSON_ALERT_TICKET", ticketId,
                String.format("{\"contentItemId\":\"%s\",\"privacyNotice\":\"NO_STUDENT_ID_EXPOSED\"}", item.getId()));

        return teacherDashboardService.getVideoEmotionTimeline(ownerTeacherId, item.getId(), null);
    }

    @Transactional
    public LessonAlertTicketDto verifyTicket(String moderatorId, String ticketId, boolean valid, String comment) {
        LessonAlertTicket ticket = getTicketOrThrow(ticketId);
        if (!"PENDING_REVIEW".equalsIgnoreCase(ticket.getStatus()) && !"REOPENED".equalsIgnoreCase(ticket.getStatus())) {
            throw new IllegalStateException("Chỉ có thể xác minh ticket ở trạng thái chờ duyệt (PENDING_REVIEW/REOPENED).");
        }

        User moderator = userRepository.findById(moderatorId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy kiểm duyệt viên"));
        LocalDateTime now = LocalDateTime.now();

        ticket.setVerifiedBy(moderatorId);
        ticket.setVerifiedAt(now);
        ticket.setModeratorComment(comment);

        if (!valid) {
            ticket.setStatus("FALSE_POSITIVE");
            ticket.setResolvedAt(now);
            ticketRepository.save(ticket);

            closeAlertsForTicket(ticketId, "DISMISSED");
            auditService.log(moderator, "VERIFY_LESSON_ALERT_FALSE_POSITIVE", "LESSON_ALERT_TICKET", ticketId,
                    String.format("{\"comment\":\"%s\"}", sanitizeJsonStr(comment)));
            publishTicketRealtime(ticket, "FALSE_POSITIVE");
            return toDto(ticket);
        }

        LocalDateTime deadline = now.plusDays(penaltyProperties.getDeadlineDays());
        LocalDateTime graceUntil = deadline.plusDays(penaltyProperties.getGraceDays());

        ticket.setStatus("ASSIGNED");
        ticket.setDeadlineAt(deadline);
        ticket.setGraceUntil(graceUntil);
        ticket.setEscalationLevel(1);
        ticket.setLastReminderDay(0);
        ticketRepository.save(ticket);

        if (ticket.getTeacher() != null) {
            notificationService.send(
                    ticket.getTeacher().getId(),
                    "Ticket cải thiện bài giảng (Hạn 90 ngày)",
                    String.format("Kiểm duyệt viên đã xác nhận đoạn bối rối cao tại bài '%s'. Vui lòng cập nhật video hoặc bổ sung giải thích trước ngày %02d/%02d/%d.",
                            ticket.getContentItem().getTitle(),
                            deadline.getDayOfMonth(), deadline.getMonthValue(), deadline.getYear()),
                    "TICKET_ASSIGNED",
                    ticketId,
                    "/dashboard/teacher?tab=emotions"
            );
        }

        publishTicketRealtime(ticket, "VERIFIED");
        auditService.log(moderator, "VERIFY_LESSON_ALERT_VALID", "LESSON_ALERT_TICKET", ticketId,
                String.format("{\"deadlineDays\":%d,\"comment\":\"%s\"}",
                        penaltyProperties.getDeadlineDays(), sanitizeJsonStr(comment)));
        return toDto(ticket);
    }

    @Transactional
    public LessonAlertTicketDto manualDecisionAfterFix(String moderatorId, String ticketId, boolean approved, String comment) {
        LessonAlertTicket ticket = getTicketOrThrow(ticketId);
        User moderator = userRepository.findById(moderatorId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy kiểm duyệt viên"));
        LocalDateTime now = LocalDateTime.now();

        ticket.setModeratorComment(comment);
        if (approved) {
            ticket.setStatus("RESOLVED");
            ticket.setResolvedAt(now);
            if (ticket.getRemeasureNote() == null || ticket.getRemeasureNote().isBlank()) {
                ticket.setRemeasureNote("Kiểm duyệt viên xác nhận bản sửa đạt yêu cầu.");
            }
            ticketRepository.save(ticket);
            closeAlertsForTicket(ticketId, "RESOLVED");
            teacherPenaltyService.markFastResponderIfEligible(ticket);
            teacherPenaltyService.recomputeCourseQualityState(ticket.getCourse(), 1);

            if (ticket.getTeacher() != null) {
                notificationService.send(
                        ticket.getTeacher().getId(),
                        "Kiểm duyệt viên đã đóng ticket bài giảng",
                        String.format("Bản sửa bài '%s' đã được kiểm duyệt viên phê duyệt và đóng ticket.",
                                ticket.getContentItem().getTitle()),
                        "TICKET_RESOLVED",
                        ticketId,
                        "/dashboard/teacher?tab=emotions"
                );
            }
            auditService.log(moderator, "MANUAL_RESOLVE_TICKET", "LESSON_ALERT_TICKET", ticketId,
                    String.format("{\"approved\":true,\"comment\":\"%s\"}", sanitizeJsonStr(comment)));
        } else {
            ticket.setStatus("REOPENED");
            ticket.setRemeasureNote("Kiểm duyệt viên mở lại ticket sau khi đối chiếu bản sửa cũ/mới.");
            ticketRepository.save(ticket);
            if (ticket.getTeacher() != null) {
                notificationService.send(
                        ticket.getTeacher().getId(),
                        "Ticket bài giảng cần sửa lại",
                        String.format("Kiểm duyệt viên mở lại ticket bài '%s'. Ghi chú: %s",
                                ticket.getContentItem().getTitle(), comment != null ? comment : ""),
                        "TICKET_REOPENED",
                        ticketId,
                        "/dashboard/teacher?tab=emotions"
                );
            }
            auditService.log(moderator, "MANUAL_REOPEN_TICKET", "LESSON_ALERT_TICKET", ticketId,
                    String.format("{\"approved\":false,\"comment\":\"%s\"}", sanitizeJsonStr(comment)));
        }
        publishTicketRealtime(ticket, approved ? "MANUALLY_RESOLVED" : "MANUALLY_REOPENED");
        return toDto(ticket);
    }

    @Transactional
    public LessonAlertTicketDto resolveAppeal(String moderatorId, String ticketId, boolean accepted, String decisionNote) {
        LessonAlertTicket ticket = getTicketOrThrow(ticketId);
        if (!"APPEALED".equalsIgnoreCase(ticket.getStatus())
                && !"PENALIZED".equalsIgnoreCase(ticket.getStatus())
                && !"OVERDUE".equalsIgnoreCase(ticket.getStatus())) {
            throw new IllegalStateException("Ticket chưa có yêu cầu kháng nghị để xử lý.");
        }

        User moderator = userRepository.findById(moderatorId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy kiểm duyệt viên"));
        LocalDateTime now = LocalDateTime.now();

        if (accepted) {
            teacherPenaltyService.reversePenaltyOnAppealAccepted(ticket, moderator, decisionNote);
            closeAlertsForTicket(ticketId, "RESOLVED");
            if (ticket.getTeacher() != null) {
                notificationService.send(
                        ticket.getTeacher().getId(),
                        "Kháng nghị chất lượng bài giảng được chấp nhận",
                        String.format("Giải trình cho bài '%s' đã được chấp nhận. Mọi hạn chế/khấu trừ liên quan đã được gỡ bỏ.",
                                ticket.getContentItem().getTitle()),
                        "APPEAL_ACCEPTED",
                        ticketId,
                        "/dashboard/teacher?tab=emotions"
                );
            }
            publishTicketRealtime(ticket, "APPEAL_ACCEPTED");
            return toDto(ticket);
        } else {
            ticket.setStatus("APPEAL_REJECTED");
            ticket.setAppealDecisionNote(decisionNote);
            ticket.setAppealDecidedBy(moderatorId);
            ticket.setAppealDecidedAt(now);
            ticketRepository.save(ticket);

            teacherPenaltyService.recomputeCourseQualityState(ticket.getCourse(), ticket.getEscalationLevel());
            auditService.log(moderator, "APPEAL_REJECTED", "LESSON_ALERT_TICKET", ticketId,
                    String.format("{\"note\":\"%s\"}", sanitizeJsonStr(decisionNote)));
            if (ticket.getTeacher() != null) {
                notificationService.send(
                        ticket.getTeacher().getId(),
                        "Kháng nghị không được chấp nhận",
                        String.format("Giải trình cho bài '%s' chưa đạt yêu cầu: %s",
                                ticket.getContentItem().getTitle(), decisionNote != null ? decisionNote : ""),
                        "APPEAL_REJECTED",
                        ticketId,
                        "/dashboard/teacher?tab=emotions"
                );
            }
            publishTicketRealtime(ticket, "APPEAL_REJECTED");
            return toDto(ticket);
        }
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getAccuracyAndShadowStats() {
        List<LessonAlertTicket> all = ticketRepository.findAllByOrderByCreatedAtDesc();
        long pendingReview = all.stream().filter(t -> "PENDING_REVIEW".equalsIgnoreCase(t.getStatus())).count();
        long assigned = all.stream().filter(t -> "ASSIGNED".equalsIgnoreCase(t.getStatus()) || "REOPENED".equalsIgnoreCase(t.getStatus())).count();
        long fixSubmitted = all.stream().filter(t -> "FIX_SUBMITTED".equalsIgnoreCase(t.getStatus())).count();
        long falsePositive = all.stream().filter(t -> "FALSE_POSITIVE".equalsIgnoreCase(t.getStatus())).count();
        long resolved = all.stream().filter(t -> "RESOLVED".equalsIgnoreCase(t.getStatus()) || "APPEAL_ACCEPTED".equalsIgnoreCase(t.getStatus())).count();
        long overdueOrPenalized = all.stream().filter(t ->
                "OVERDUE".equalsIgnoreCase(t.getStatus())
                        || "PENALIZED".equalsIgnoreCase(t.getStatus())
                        || "APPEAL_REJECTED".equalsIgnoreCase(t.getStatus())).count();
        long appealed = all.stream().filter(t -> "APPEALED".equalsIgnoreCase(t.getStatus())).count();
        long verifiedReal = all.stream().filter(t -> t.getVerifiedAt() != null && !"FALSE_POSITIVE".equalsIgnoreCase(t.getStatus())).count();
        long totalVerified = verifiedReal + falsePositive;
        double falsePositiveRate = totalVerified > 0 ? Math.round(((double) falsePositive / totalVerified) * 1000.0) / 10.0 : 0.0;

        Map<String, Object> res = new LinkedHashMap<>(teacherPenaltyService.getQualityFundSummary());
        res.put("totalTickets", all.size());
        res.put("pendingReviewCount", pendingReview);
        res.put("assignedCount", assigned);
        res.put("fixSubmittedCount", fixSubmitted);
        res.put("resolvedCount", resolved);
        res.put("falsePositiveCount", falsePositive);
        res.put("verifiedRealCount", verifiedReal);
        res.put("falsePositiveRate", falsePositiveRate);
        res.put("overdueOrPenalizedCount", overdueOrPenalized);
        res.put("appealedCount", appealed);
        return res;
    }

    // =========================================================================
    // LUỒNG GIẢNG VIÊN (TEACHER) — GĐ 2 & GĐ 4
    // =========================================================================

    @Transactional(readOnly = true)
    public List<LessonAlertTicketDto> listForTeacher(String teacherId) {
        return ticketRepository.findByTeacherIdOrderByCreatedAtDesc(teacherId)
                .stream()
                .map(this::toDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getTeacherConsentStatus(String teacherId) {
        User teacher = userRepository.findById(teacherId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy giảng viên"));
        String currentVersion = penaltyProperties.getTermsVersion();
        boolean accepted = currentVersion.equals(teacher.getPenaltyTermsVersion())
                && teacher.getPenaltyTermsAcceptedAt() != null;

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("termsVersion", currentVersion);
        res.put("accepted", accepted);
        res.put("acceptedVersion", teacher.getPenaltyTermsVersion());
        res.put("acceptedAt", teacher.getPenaltyTermsAcceptedAt());
        res.put("shadowMode", penaltyProperties.isShadowMode());
        res.put("deadlineDays", penaltyProperties.getDeadlineDays());
        res.put("graceDays", penaltyProperties.getGraceDays());
        res.put("escrowDeductionPercent", penaltyProperties.getEscrowDeductionPercent());
        return res;
    }

    @Transactional
    public Map<String, Object> acceptPenaltyTerms(String teacherId) {
        User teacher = userRepository.findById(teacherId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy giảng viên"));
        teacher.setPenaltyTermsVersion(penaltyProperties.getTermsVersion());
        teacher.setPenaltyTermsAcceptedAt(LocalDateTime.now());
        userRepository.save(teacher);

        auditService.log(teacher, "ACCEPT_QUALITY_PENALTY_TERMS", "USER", teacherId,
                String.format("{\"termsVersion\":\"%s\"}", penaltyProperties.getTermsVersion()));
        return getTeacherConsentStatus(teacherId);
    }

    @Transactional
    public LessonAlertTicketDto submitFix(String teacherId, String ticketId, SubmitLessonFixRequest req) {
        LessonAlertTicket ticket = getTicketOrThrow(ticketId);
        if (ticket.getTeacher() == null || !ticket.getTeacher().getId().equals(teacherId)) {
            throw new SecurityException("Bạn không có quyền nộp bản sửa cho ticket này.");
        }
        if (!List.of("ASSIGNED", "REOPENED", "OVERDUE").contains(ticket.getStatus().toUpperCase())) {
            throw new IllegalStateException("Chỉ có thể nộp bản sửa khi ticket đang chờ xử lý (ASSIGNED/REOPENED/OVERDUE).");
        }

        User teacher = userRepository.findById(teacherId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy giảng viên"));
        String requiredTermsVersion = penaltyProperties.getTermsVersion();
        boolean hasTermsAccepted = requiredTermsVersion.equals(teacher.getPenaltyTermsVersion());
        if (!hasTermsAccepted) {
            if (req != null && req.acceptTerms()) {
                acceptPenaltyTerms(teacherId);
            } else {
                throw new IllegalStateException("Giảng viên cần xác nhận đồng ý điều khoản đảm bảo chất lượng trước khi nộp bản sửa.");
            }
        }

        ContentItem item = ticket.getContentItem();
        String oldTitle = item.getTitle();
        MediaAsset oldMedia = item.getVideoMedia();
        String oldMediaId = oldMedia != null ? oldMedia.getId() : null;
        String oldBodyHtml = item.getBodyHtml();

        MediaAsset newMedia = null;
        if (req != null && req.newVideoMediaId() != null && !req.newVideoMediaId().isBlank()) {
            newMedia = mediaAssetRepository.findById(req.newVideoMediaId().trim())
                    .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy file video mới"));
        }

        String sanitizedSupplement = (req != null && req.supplementHtml() != null)
                ? htmlSanitizerService.sanitize(req.supplementHtml())
                : null;
        String fixNote = req != null ? req.fixNote() : null;

        String baselineMediaId = ticket.getBaselineMedia() != null ? ticket.getBaselineMedia().getId() : null;
        boolean mediaChangedInReq = newMedia != null && !Objects.equals(newMedia.getId(), baselineMediaId);
        boolean mediaAlreadyChangedSinceBaseline = item.getVideoMedia() != null
                && !Objects.equals(item.getVideoMedia().getId(), baselineMediaId);
        boolean hasSupplement = sanitizedSupplement != null && !ContentRevisionService.stripHtml(sanitizedSupplement).isBlank();
        boolean revisionBumpedSinceVerify = item.getCurrentRevisionId() != null
                && !Objects.equals(item.getCurrentRevisionId(), ticket.getBaselineRevisionId());

        // Lớp 1: Bắt buộc phải có thay đổi thật (đổi video hoặc có nội dung bổ trợ/bài sửa thực)
        if (!mediaChangedInReq && !mediaAlreadyChangedSinceBaseline && !hasSupplement && !revisionBumpedSinceVerify) {
            throw new IllegalArgumentException(
                    "Bản sửa chưa có thay đổi thật: vui lòng chọn video bài giảng mới hoặc bổ sung nội dung giải thích / bài tập bổ trợ.");
        }

        if (newMedia != null) {
            item.setVideoMedia(newMedia);
        }
        if (hasSupplement) {
            String baseHtml = item.getBodyHtml() != null ? item.getBodyHtml() : "";
            String combined = baseHtml.isBlank()
                    ? sanitizedSupplement
                    : baseHtml + "<hr/><h4>Nội dung bổ trợ khắc phục điểm nghẽn</h4>" + sanitizedSupplement;
            item.setBodyHtml(combined);
        }
        contentItemRepository.save(item);

        ContentItemRevision fixRev = contentRevisionService.recordUpdateRevision(
                item, oldTitle, oldMediaId, oldMedia, oldBodyHtml, teacherId,
                fixNote != null && !fixNote.isBlank() ? fixNote : "Nộp bản sửa ticket #" + ticket.getId().substring(0, 8));
        if (fixRev == null) {
            fixRev = contentRevisionService.ensureBaselineRevision(item, teacherId);
        }

        LocalDateTime now = LocalDateTime.now();
        ticket.setStatus("FIX_SUBMITTED");
        ticket.setFixSubmittedAt(now);
        ticket.setFixNote(fixNote);
        ticket.setFixSupplementHtml(sanitizedSupplement);
        ticket.setFixMedia(item.getVideoMedia());
        ticket.setFixRevisionId(fixRev != null ? fixRev.getId() : item.getCurrentRevisionId());
        ticket.setRemeasureNewStudents(0);
        ticket.setRemeasureConfusedRatio(null);
        ticket.setRemeasureNote("Đã nộp bản sửa. Hệ thống sẽ tự động đo lại khi có đủ " + penaltyProperties.getMinStudents() + " học viên mới xem.");
        ticketRepository.save(ticket);

        closeAlertsForTicket(ticketId, "RESOLVED");
        auditService.log(teacher, "SUBMIT_LESSON_ALERT_FIX", "LESSON_ALERT_TICKET", ticketId,
                String.format("{\"mediaChanged\":%s,\"hasSupplement\":%s}", mediaChangedInReq || mediaAlreadyChangedSinceBaseline, hasSupplement));
        publishTicketRealtime(ticket, "FIX_SUBMITTED");
        notifyModerators(
                "Giảng viên vừa nộp bản sửa bài giảng",
                String.format("GV %s đã nộp bản sửa cho bài '%s'. Vui lòng kiểm tra đối chiếu.",
                        teacher.getFullName(), item.getTitle()),
                "TICKET_FIX_SUBMITTED",
                ticketId
        );

        return toDto(ticket);
    }

    @Transactional
    public LessonAlertTicketDto submitAppeal(String teacherId, String ticketId, String reason) {
        if (reason == null || reason.isBlank()) {
            throw new IllegalArgumentException("Vui lòng nhập lý do giải trình / kháng nghị.");
        }
        LessonAlertTicket ticket = getTicketOrThrow(ticketId);
        if (ticket.getTeacher() == null || !ticket.getTeacher().getId().equals(teacherId)) {
            throw new SecurityException("Bạn không có quyền kháng nghị ticket này.");
        }
        if (!List.of("OVERDUE", "PENALIZED", "REOPENED").contains(ticket.getStatus().toUpperCase())) {
            throw new IllegalStateException("Chỉ có thể gửi kháng nghị khi ticket quá hạn, bị mở lại hoặc bị xử phạt.");
        }

        User teacher = userRepository.findById(teacherId).orElse(null);
        ticket.setStatus("APPEALED");
        ticket.setAppealReason(reason.trim());
        ticket.setAppealedAt(LocalDateTime.now());
        ticketRepository.save(ticket);

        auditService.log(teacher, "APPEAL_LESSON_ALERT_TICKET", "LESSON_ALERT_TICKET", ticketId,
                String.format("{\"reason\":\"%s\"}", sanitizeJsonStr(reason)));
        publishTicketRealtime(ticket, "APPEALED");
        notifyModerators(
                "Giảng viên vừa gửi kháng nghị điểm nghẽn",
                String.format("GV %s đã gửi giải trình kháng nghị cho bài '%s'.",
                        teacher != null ? teacher.getFullName() : "",
                        ticket.getContentItem() != null ? ticket.getContentItem().getTitle() : ""),
                "TICKET_APPEALED",
                ticketId
        );
        return toDto(ticket);
    }

    @Transactional
    public LessonAlertRemeasureService.RemeasureOutcome triggerRemeasure(String ticketId) {
        LessonAlertTicket ticket = getTicketOrThrow(ticketId);
        return remeasureService.evaluateFixSubmittedTicket(ticket);
    }

    private void closeAlertsForTicket(String ticketId, String newAlertStatus) {
        List<LessonAlert> linked = lessonAlertRepository.findAll().stream()
                .filter(a -> ticketId.equals(a.getTicketId()))
                .toList();
        for (LessonAlert a : linked) {
            a.setStatus(newAlertStatus);
        }
        if (!linked.isEmpty()) {
            lessonAlertRepository.saveAll(linked);
        }
    }

    private LessonAlertTicket getTicketOrThrow(String ticketId) {
        return ticketRepository.findById(ticketId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy ticket cảnh báo: " + ticketId));
    }

    private LessonAlertTicketDto toDto(LessonAlertTicket ticket) {
        List<ContentItemRevision> revisions = ticket.getContentItem() != null
                ? revisionRepository.findByContentItemIdOrderByVersionNumberDesc(ticket.getContentItem().getId())
                : List.of();
        return LessonAlertTicketDto.from(ticket, objectMapper, revisions);
    }

    private String sanitizeJsonStr(String s) {
        return s == null ? "" : s.replace("\\", "\\\\").replace("\"", "'").replace("\n", " ").replace("\r", "");
    }

    private void publishTicketRealtime(LessonAlertTicket ticket, String action) {
        if (ticket == null) return;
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

    private void notifyModerators(String title, String content, String type, String referenceId) {
        List<User> moderators = userRepository.findByRoleOrderByCreatedAtAsc("MODERATOR");
        for (User mod : moderators) {
            if ("ACTIVE".equalsIgnoreCase(mod.getStatus()) && mod.getDeletedAt() == null) {
                notificationService.send(mod.getId(), title, content, type, referenceId, "/admin/lesson-alerts");
            }
        }
    }
}
