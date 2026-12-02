package com.elearning.emotion.scheduler;

import com.elearning.emotion.config.PenaltyProperties;
import com.elearning.emotion.entity.LessonAlertTicket;
import com.elearning.emotion.repository.LessonAlertTicketRepository;
import com.elearning.emotion.service.LessonAlertRemeasureService;
import com.elearning.emotion.service.NotificationService;
import com.elearning.emotion.service.TeacherPenaltyService;
import com.elearning.emotion.service.realtime.RealtimePublisher;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.List;
import java.util.Map;

/**
 * GĐ 3 & GĐ 4: Job chạy hằng ngày (cùng kiểu RewardSettlementJob):
 * - Gửi nhắc nhở tại mốc ngày 30, 60, 80, 87 từ lúc kiểm duyệt viên xác nhận.
 * - Đo lại các ticket đang ở trạng thái FIX_SUBMITTED bằng dữ liệu học viên mới.
 * - Chuyển OVERDUE khi quá hạn 90 ngày, và áp dụng xử phạt bậc thang / Shadow Mode khi quá hạn + 7 ngày ân hạn.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class LessonAlertDailyJob {

    private final LessonAlertTicketRepository ticketRepository;
    private final LessonAlertRemeasureService remeasureService;
    private final TeacherPenaltyService teacherPenaltyService;
    private final PenaltyProperties penaltyProperties;
    private final NotificationService notificationService;
    private final RealtimePublisher realtimePublisher;
    private final PlatformTransactionManager txManager;

    @Scheduled(cron = "0 30 2 * * *", zone = "Asia/Ho_Chi_Minh")
    public void processDailyTickets() {
        log.info("[LessonAlertDailyJob] Bắt đầu kiểm tra hạn xử lý, nhắc nhở & đo lại ticket bài giảng...");
        TransactionTemplate tx = new TransactionTemplate(txManager);
        LocalDateTime now = LocalDateTime.now();

        // 1. Đo lại các ticket FIX_SUBMITTED
        List<String> fixIds = ticketRepository.findByStatusIn(List.of("FIX_SUBMITTED"))
                .stream().map(LessonAlertTicket::getId).toList();
        for (String id : fixIds) {
            try {
                tx.executeWithoutResult(status ->
                        ticketRepository.findById(id).ifPresent(remeasureService::evaluateFixSubmittedTicket)
                );
            } catch (Exception ex) {
                log.error("[LessonAlertDailyJob] Lỗi đo lại ticket {}: {}", id, ex.getMessage(), ex);
            }
        }

        // 2. Nhắc nhở mốc 30, 60, 80, 87 và đánh dấu OVERDUE cho ASSIGNED / REOPENED
        List<String> activeIds = ticketRepository.findByStatusIn(List.of("ASSIGNED", "REOPENED"))
                .stream().map(LessonAlertTicket::getId).toList();
        for (String id : activeIds) {
            try {
                tx.executeWithoutResult(status ->
                        ticketRepository.findById(id).ifPresent(t -> processRemindersAndExpiry(t, now))
                );
            } catch (Exception ex) {
                log.error("[LessonAlertDailyJob] Lỗi xử lý nhắc nhở/hết hạn ticket {}: {}", id, ex.getMessage(), ex);
            }
        }

        // 3. Áp dụng phạt / Shadow Mode khi OVERDUE quá 7 ngày ân hạn
        List<String> overdueIds = ticketRepository.findByStatusIn(List.of("OVERDUE"))
                .stream().map(LessonAlertTicket::getId).toList();
        for (String id : overdueIds) {
            try {
                tx.executeWithoutResult(status ->
                        ticketRepository.findById(id).ifPresent(t -> {
                            LocalDateTime graceUntil = t.getGraceUntil() != null
                                    ? t.getGraceUntil()
                                    : (t.getDeadlineAt() != null ? t.getDeadlineAt().plusDays(penaltyProperties.getGraceDays()) : null);
                            if (graceUntil != null && now.isAfter(graceUntil)) {
                                teacherPenaltyService.applyOverdueEscalation(t);
                            }
                        })
                );
            } catch (Exception ex) {
                log.error("[LessonAlertDailyJob] Lỗi áp dụng xử phạt ticket {}: {}", id, ex.getMessage(), ex);
            }
        }

        realtimePublisher.publishToModerationStaff("lesson-alert-ticket", Map.of("action", "DAILY_JOB"));
        realtimePublisher.publishToModerationStaff("admin-stats", Map.of("reason", "LESSON_ALERT_DAILY_JOB"));
    }

    private void processRemindersAndExpiry(LessonAlertTicket ticket, LocalDateTime now) {
        if (ticket.getVerifiedAt() == null || ticket.getDeadlineAt() == null) return;

        if (now.isAfter(ticket.getDeadlineAt())) {
            ticket.setStatus("OVERDUE");
            if (ticket.getGraceUntil() == null) {
                ticket.setGraceUntil(ticket.getDeadlineAt().plusDays(penaltyProperties.getGraceDays()));
            }
            ticketRepository.save(ticket);

            if (ticket.getTeacher() != null) {
                notificationService.send(
                        ticket.getTeacher().getId(),
                        "Ticket bài giảng đã quá hạn 90 ngày!",
                        String.format("Bài '%s' đã quá hạn xử lý. Bạn còn %d ngày ân hạn để nộp bản sửa trước khi áp dụng chế tài chất lượng.",
                                ticket.getContentItem().getTitle(), penaltyProperties.getGraceDays()),
                        "TICKET_OVERDUE",
                        ticket.getId(),
                        "/dashboard/teacher?tab=emotions"
                );
                realtimePublisher.publishToUser(ticket.getTeacher().getId(), "lesson-alert-ticket",
                        Map.of("ticketId", ticket.getId(), "action", "OVERDUE", "status", "OVERDUE"));
            }
            realtimePublisher.publishToModerationStaff("lesson-alert-ticket",
                    Map.of("ticketId", ticket.getId(), "action", "OVERDUE", "status", "OVERDUE"));
            return;
        }

        long elapsedDays = ChronoUnit.DAYS.between(ticket.getVerifiedAt(), now);
        long daysRemaining = Math.max(0, ChronoUnit.DAYS.between(now, ticket.getDeadlineAt()));
        int lastSent = ticket.getLastReminderDay() != null ? ticket.getLastReminderDay() : 0;

        Integer milestoneToSend = penaltyProperties.getReminderDays().stream()
                .filter(m -> elapsedDays >= m && m > lastSent)
                .max(Comparator.naturalOrder())
                .orElse(null);

        if (milestoneToSend != null) {
            ticket.setLastReminderDay(milestoneToSend);
            ticketRepository.save(ticket);

            if (ticket.getTeacher() != null) {
                String title = milestoneToSend >= 80
                        ? "Khẩn cấp: Sắp hết hạn xử lý điểm nghẽn bài giảng"
                        : "Nhắc nhở xử lý điểm nghẽn bài giảng";
                String content = String.format("Mốc ngày %d/90: Bài '%s' còn %d ngày trước hạn nộp bản sửa.",
                        milestoneToSend, ticket.getContentItem().getTitle(), daysRemaining);
                notificationService.send(
                        ticket.getTeacher().getId(),
                        title,
                        content,
                        "TICKET_REMINDER",
                        ticket.getId(),
                        "/dashboard/teacher?tab=emotions"
                );
                realtimePublisher.publishToUser(ticket.getTeacher().getId(), "lesson-alert-ticket",
                        Map.of("ticketId", ticket.getId(), "reminderDay", milestoneToSend, "daysRemaining", daysRemaining));
            }
        }
    }
}
