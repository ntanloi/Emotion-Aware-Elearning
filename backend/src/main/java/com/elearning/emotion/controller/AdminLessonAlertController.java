package com.elearning.emotion.controller;

import com.elearning.emotion.dto.VideoEmotionTimelineDto;
import com.elearning.emotion.dto.moderation.*;
import com.elearning.emotion.scheduler.LessonAlertDailyJob;
import com.elearning.emotion.service.LessonAlertRemeasureService;
import com.elearning.emotion.service.LessonAlertTicketService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * GĐ 1, 3, 4, 5: Cổng kiểm duyệt viên xử lý các ticket điểm nghẽn cảm xúc bài giảng video.
 * Quyền riêng tư: chỉ trả video bài giảng & số liệu tổng hợp, mọi lượt xem đều ghi AuditLog.
 */
@RestController
@RequestMapping("/api/admin/lesson-alerts")
@PreAuthorize("hasRole('MODERATOR')")
@RequiredArgsConstructor
public class AdminLessonAlertController {

    private final LessonAlertTicketService ticketService;
    private final LessonAlertDailyJob dailyJob;

    @GetMapping
    public ResponseEntity<List<LessonAlertTicketDto>> listTickets(
            @RequestParam(required = false) String status) {
        return ResponseEntity.ok(ticketService.listForModerator(status));
    }

    @GetMapping("/stats")
    public ResponseEntity<Map<String, Object>> getAccuracyAndShadowStats() {
        return ResponseEntity.ok(ticketService.getAccuracyAndShadowStats());
    }

    @GetMapping("/{ticketId}")
    public ResponseEntity<LessonAlertTicketDto> getTicketDetail(
            @AuthenticationPrincipal String moderatorId,
            @PathVariable String ticketId) {
        return ResponseEntity.ok(ticketService.getDetailForModerator(moderatorId, ticketId));
    }

    @GetMapping("/{ticketId}/timeline")
    public ResponseEntity<VideoEmotionTimelineDto> getLessonTimelineReadOnly(
            @AuthenticationPrincipal String moderatorId,
            @PathVariable String ticketId) {
        return ResponseEntity.ok(ticketService.getTimelineForModerator(moderatorId, ticketId));
    }

    @PostMapping("/{ticketId}/verify")
    public ResponseEntity<LessonAlertTicketDto> verifyTicket(
            @AuthenticationPrincipal String moderatorId,
            @PathVariable String ticketId,
            @RequestBody VerifyLessonTicketRequest req) {
        return ResponseEntity.ok(ticketService.verifyTicket(moderatorId, ticketId, req.valid(), req.comment()));
    }

    @PostMapping("/{ticketId}/decide-fix")
    public ResponseEntity<LessonAlertTicketDto> decideAfterFix(
            @AuthenticationPrincipal String moderatorId,
            @PathVariable String ticketId,
            @RequestBody ManualTicketDecisionRequest req) {
        return ResponseEntity.ok(ticketService.manualDecisionAfterFix(moderatorId, ticketId, req.approved(), req.comment()));
    }

    @PostMapping("/{ticketId}/resolve-appeal")
    public ResponseEntity<LessonAlertTicketDto> resolveAppeal(
            @AuthenticationPrincipal String moderatorId,
            @PathVariable String ticketId,
            @RequestBody ResolveAppealRequest req) {
        return ResponseEntity.ok(ticketService.resolveAppeal(moderatorId, ticketId, req.accepted(), req.decisionNote()));
    }

    @PostMapping("/{ticketId}/remeasure")
    public ResponseEntity<LessonAlertRemeasureService.RemeasureOutcome> triggerRemeasure(
            @PathVariable String ticketId) {
        return ResponseEntity.ok(ticketService.triggerRemeasure(ticketId));
    }

    @PostMapping("/run-daily-job")
    public ResponseEntity<Map<String, Object>> runDailyJobNow() {
        dailyJob.processDailyTickets();
        return ResponseEntity.ok(Map.of("success", true));
    }
}
