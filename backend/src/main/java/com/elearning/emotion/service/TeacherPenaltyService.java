package com.elearning.emotion.service;

import com.elearning.emotion.config.PenaltyProperties;
import com.elearning.emotion.entity.*;
import com.elearning.emotion.repository.*;
import com.elearning.emotion.service.realtime.RealtimePublisher;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * GĐ 4 & GĐ 5: Quản lý hình phạt theo bậc thang, trừ 10% quỹ giữ hộ vào Quỹ chất lượng nền tảng,
 * huy hiệu "Phản hồi nhanh" / "Đang cải thiện", kháng nghị và chế độ chạy thử Shadow Mode.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class TeacherPenaltyService {

    private final LessonAlertTicketRepository ticketRepository;
    private final CourseRepository courseRepository;
    private final RewardEscrowRepository rewardEscrowRepository;
    private final TeacherWalletEntryRepository teacherWalletEntryRepository;
    private final PlatformQualityFundEntryRepository platformQualityFundEntryRepository;
    private final UserRepository userRepository;
    private final PenaltyProperties penaltyProperties;
    private final NotificationService notificationService;
    private final AuditService auditService;
    private final RealtimePublisher realtimePublisher;

    /**
     * Đánh giá và áp dụng bậc thang xử phạt khi ticket quá hạn + hết 7 ngày ân hạn.
     * Mỗi ticket chỉ bị phạt tiền tối đa một lần.
     */
    @Transactional
    public void applyOverdueEscalation(LessonAlertTicket ticket) {
        if (ticket == null || ticket.getCourse() == null) return;
        if (Boolean.TRUE.equals(ticket.getPenaltyApplied())) {
            return;
        }
        if ("RESOLVED".equalsIgnoreCase(ticket.getStatus())
                || "FALSE_POSITIVE".equalsIgnoreCase(ticket.getStatus())
                || "APPEAL_ACCEPTED".equalsIgnoreCase(ticket.getStatus())) {
            return;
        }

        Course course = courseRepository.findById(ticket.getCourse().getId()).orElse(ticket.getCourse());
        LocalDateTime now = LocalDateTime.now();

        long priorOverdueCount = ticketRepository.countOverdueOrPenalizedByCourseId(course.getId());
        // Bao gồm chính ticket hiện tại nếu nó chưa nằm trong bộ đếm PENALIZED/OVERDUE
        int overdueOrdinal = (int) priorOverdueCount + ("OVERDUE".equalsIgnoreCase(ticket.getStatus()) ? 0 : 1);
        overdueOrdinal = Math.max(2, overdueOrdinal + 1); // Mức 1: nhắc nhở ngày 0..90; Quá hạn đầu tiên -> Mức 2, thứ 2 -> Mức 3, từ thứ 3 -> Mức 4
        int escalationLevel = Math.min(4, Math.max(2, priorOverdueCount <= 1 ? 2 : (priorOverdueCount == 2 ? 3 : 4)));

        BigDecimal holdingEscrow = rewardEscrowRepository.sumHoldingByCourseId(course.getId());
        if (holdingEscrow == null) holdingEscrow = BigDecimal.ZERO;
        BigDecimal percent = penaltyProperties.getEscrowDeductionPercent() != null
                ? penaltyProperties.getEscrowDeductionPercent()
                : BigDecimal.TEN;
        BigDecimal penaltyAmount = holdingEscrow
                .multiply(percent)
                .divide(BigDecimal.valueOf(100), 0, RoundingMode.HALF_UP);

        ticket.setEscalationLevel(escalationLevel);
        ticket.setPenaltyAmount(penaltyAmount);
        ticket.setPenalizedAt(now);

        if (penaltyProperties.isShadowMode()) {
            // GĐ 5: Shadow Mode — tính toán & lưu quỹ mô phỏng, KHÔNG trừ ví thật và KHÔNG chặn khóa học
            ticket.setShadowModeCalculated(true);
            ticket.setPenaltyApplied(false);
            ticket.setStatus("OVERDUE");
            ticketRepository.save(ticket);

            platformQualityFundEntryRepository.save(PlatformQualityFundEntry.builder()
                    .ticketId(ticket.getId())
                    .courseId(course.getId())
                    .teacherId(ticket.getTeacher().getId())
                    .amount(penaltyAmount)
                    .shadowMode(true)
                    .note(String.format("[Shadow Mode] Dự kiến trừ %s%% quỹ giữ (%s đ) mức %d cho bài '%s'",
                            percent.stripTrailingZeros().toPlainString(),
                            penaltyAmount.toPlainString(),
                            escalationLevel,
                            ticket.getContentItem() != null ? ticket.getContentItem().getTitle() : ""))
                    .build());

            auditService.log(null, "SHADOW_PENALTY_CALCULATED", "LESSON_ALERT_TICKET", ticket.getId(),
                    String.format("{\"escalationLevel\":%d,\"simulatedPenalty\":%s,\"courseId\":\"%s\"}",
                            escalationLevel, penaltyAmount.toPlainString(), course.getId()));
            log.info("[ShadowMode] Ticket {} level={} simulated penalty={} đ", ticket.getId(), escalationLevel, penaltyAmount);
            return;
        }

        // Chế độ thực tế: ghi bút toán PENALTY âm vào sổ cái ví giảng viên & cộng Quỹ chất lượng nền tảng
        if (penaltyAmount.signum() > 0 && !platformQualityFundEntryRepository.existsByTicketIdAndShadowModeFalse(ticket.getId())) {
            String desc = String.format("Phạt chất lượng bài giảng (%s%% escrow HOLDING khóa '%s') - Ticket #%s",
                    percent.stripTrailingZeros().toPlainString(),
                    course.getTitle(),
                    ticket.getId().substring(0, 8));

            teacherWalletEntryRepository.save(TeacherWalletEntry.builder()
                    .teacher(ticket.getTeacher())
                    .ticketId(ticket.getId())
                    .type("PENALTY")
                    .amount(penaltyAmount.negate())
                    .availableAt(now)
                    .description(desc)
                    .build());

            platformQualityFundEntryRepository.save(PlatformQualityFundEntry.builder()
                    .ticketId(ticket.getId())
                    .courseId(course.getId())
                    .teacherId(ticket.getTeacher().getId())
                    .amount(penaltyAmount)
                    .shadowMode(false)
                    .note(desc)
                    .build());
        }

        ticket.setPenaltyApplied(true);
        ticket.setShadowModeCalculated(false);
        ticket.setStatus("PENALIZED");
        ticketRepository.save(ticket);

        recomputeCourseQualityState(course, escalationLevel);

        User teacher = ticket.getTeacher();
        if (teacher != null) {
            notificationService.send(
                    teacher.getId(),
                    "Áp dụng chế tài chất lượng bài giảng",
                    String.format("Khóa '%s' có ticket quá hạn (Mức %d). Khoản khấu trừ Quỹ chất lượng: %,d đ. Bạn có thể gửi giải trình kháng nghị.",
                            course.getTitle(), escalationLevel, penaltyAmount.longValue()),
                    "PENALTY_APPLIED",
                    ticket.getId(),
                    "/dashboard/teacher?tab=emotions"
            );
            realtimePublisher.publishToUser(teacher.getId(), "wallet-update", Map.of("ticketId", ticket.getId()));
            realtimePublisher.publishToUser(teacher.getId(), "lesson-alert-ticket",
                    Map.of("ticketId", ticket.getId(), "action", "PENALIZED", "status", ticket.getStatus()));
        }
        realtimePublisher.publishToModerationStaff("lesson-alert-ticket",
                Map.of("ticketId", ticket.getId(), "action", "PENALIZED", "status", ticket.getStatus()));
        realtimePublisher.publishToModerationStaff("admin-stats",
                Map.of("reason", "PENALIZED", "ticketId", ticket.getId()));

        auditService.log(null, "PENALTY_APPLIED", "LESSON_ALERT_TICKET", ticket.getId(),
                String.format("{\"escalationLevel\":%d,\"penaltyAmount\":%s,\"courseId\":\"%s\"}",
                        escalationLevel, penaltyAmount.toPlainString(), course.getId()));
    }

    /**
     * Gắn huy hiệu "Phản hồi nhanh" nếu giảng viên sửa và được chốt RESOLVED trong <= 30 ngày.
     */
    @Transactional
    public void markFastResponderIfEligible(LessonAlertTicket ticket) {
        if (ticket == null || ticket.getVerifiedAt() == null || ticket.getCourse() == null) return;
        LocalDateTime resolvedTime = ticket.getFixSubmittedAt() != null ? ticket.getFixSubmittedAt() : LocalDateTime.now();
        long daysTaken = ChronoUnit.DAYS.between(ticket.getVerifiedAt(), resolvedTime);
        if (daysTaken <= penaltyProperties.getFastResponseDays()) {
            ticket.setFastResponder(true);
            ticketRepository.save(ticket);
            Course course = courseRepository.findById(ticket.getCourse().getId()).orElse(ticket.getCourse());
            long overdueCount = ticketRepository.countOverdueOrPenalizedByCourseId(course.getId());
            if (overdueCount == 0) {
                course.setQualityBadge("FAST_RESPONDER");
                courseRepository.save(course);
            }
        }
    }

    /**
     * Khôi phục / đảo bút toán PENALTY khi kiểm duyệt viên chấp nhận kháng nghị của giảng viên.
     */
    @Transactional
    public void reversePenaltyOnAppealAccepted(LessonAlertTicket ticket, User moderator, String note) {
        if (ticket == null) return;
        LocalDateTime now = LocalDateTime.now();

        if (Boolean.TRUE.equals(ticket.getPenaltyApplied())
                && ticket.getPenaltyAmount() != null
                && ticket.getPenaltyAmount().signum() > 0) {
            BigDecimal refundAmt = ticket.getPenaltyAmount();
            teacherWalletEntryRepository.save(TeacherWalletEntry.builder()
                    .teacher(ticket.getTeacher())
                    .ticketId(ticket.getId())
                    .type("PENALTY")
                    .amount(refundAmt)
                    .availableAt(now)
                    .description("Hoàn trả khoản phạt sau khi chấp nhận kháng nghị - Ticket #" + ticket.getId().substring(0, 8))
                    .build());

            platformQualityFundEntryRepository.save(PlatformQualityFundEntry.builder()
                    .ticketId(ticket.getId())
                    .courseId(ticket.getCourse().getId())
                    .teacherId(ticket.getTeacher().getId())
                    .amount(refundAmt.negate())
                    .shadowMode(false)
                    .note("Hoàn trả Quỹ chất lượng do chấp nhận kháng nghị")
                    .build());
        }

        ticket.setStatus("APPEAL_ACCEPTED");
        ticket.setPenaltyApplied(false);
        ticket.setAppealDecisionNote(note);
        ticket.setAppealDecidedBy(moderator != null ? moderator.getId() : null);
        ticket.setAppealDecidedAt(now);
        ticket.setResolvedAt(now);
        ticketRepository.save(ticket);

        Course course = courseRepository.findById(ticket.getCourse().getId()).orElse(ticket.getCourse());
        recomputeCourseQualityState(course, 1);

        auditService.log(moderator, "APPEAL_ACCEPTED", "LESSON_ALERT_TICKET", ticket.getId(),
                String.format("{\"note\":\"%s\",\"refunded\":%s}",
                        note != null ? note.replace("\"", "'") : "",
                        ticket.getPenaltyAmount() != null ? ticket.getPenaltyAmount().toPlainString() : "0"));
    }

    @Transactional
    public void recomputeCourseQualityState(Course course, int latestEscalationLevel) {
        if (course == null) return;
        long overdueCount = ticketRepository.countOverdueOrPenalizedByCourseId(course.getId());
        course.setOverdueTicketCount((int) overdueCount);

        if (overdueCount <= 0) {
            course.setQualityStatus("NORMAL");
            course.setFeaturedSuppressed(false);
            course.setEnrollmentBlocked(false);
            if ("IMPROVING".equalsIgnoreCase(course.getQualityBadge())) {
                course.setQualityBadge(null);
            }
        } else if (overdueCount == 1 && latestEscalationLevel <= 2) {
            course.setQualityStatus("IMPROVING");
            course.setQualityBadge("IMPROVING");
            course.setFeaturedSuppressed(false);
            course.setEnrollmentBlocked(false);
        } else if (overdueCount == 2 || latestEscalationLevel == 3) {
            course.setQualityStatus("RESTRICTED");
            course.setQualityBadge(null); // Mức 3: mất huy hiệu & vị trí gợi ý + chặn nhận học viên mới
            course.setFeaturedSuppressed(true);
            course.setEnrollmentBlocked(true);
        } else {
            course.setQualityStatus("ELIGIBLE_FOR_SUSPEND");
            course.setQualityBadge(null);
            course.setFeaturedSuppressed(true);
            course.setEnrollmentBlocked(true);
        }

        courseRepository.save(course);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getQualityFundSummary() {
        BigDecimal realTotal = platformQualityFundEntryRepository.sumRealFundTotal();
        BigDecimal shadowTotal = platformQualityFundEntryRepository.sumShadowFundTotal();
        List<PlatformQualityFundEntry> recentEntries = platformQualityFundEntryRepository.findAllByOrderByCreatedAtDesc()
                .stream().limit(25).toList();

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("shadowMode", penaltyProperties.isShadowMode());
        res.put("realFundTotal", realTotal != null ? realTotal : BigDecimal.ZERO);
        res.put("shadowSimulatedTotal", shadowTotal != null ? shadowTotal : BigDecimal.ZERO);
        res.put("escrowDeductionPercent", penaltyProperties.getEscrowDeductionPercent());
        res.put("entries", recentEntries);
        return res;
    }
}
