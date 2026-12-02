package com.elearning.emotion.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.UuidGenerator;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "lesson_alert_tickets")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class LessonAlertTicket {

    @Id
    @UuidGenerator
    @Column(columnDefinition = "CHAR(36)")
    private String id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "content_item_id", nullable = false)
    private ContentItem contentItem;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "course_id", nullable = false)
    private Course course;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "teacher_id", nullable = false)
    private User teacher;

    /**
     * PENDING_REVIEW | FALSE_POSITIVE | ASSIGNED | FIX_SUBMITTED |
     * RESOLVED | REOPENED | OVERDUE | PENALIZED | APPEALED | APPEAL_ACCEPTED | APPEAL_REJECTED
     */
    @Column(nullable = false, length = 30)
    @Builder.Default
    private String status = "PENDING_REVIEW";

    @Column(name = "segments_json", columnDefinition = "LONGTEXT", nullable = false)
    private String segmentsJson;

    @Column(name = "primary_start_sec", nullable = false)
    @Builder.Default
    private Integer primaryStartSec = 0;

    @Column(name = "primary_end_sec", nullable = false)
    @Builder.Default
    private Integer primaryEndSec = 0;

    @Column(name = "baseline_confused_ratio", nullable = false, precision = 6, scale = 4)
    @Builder.Default
    private BigDecimal baselineConfusedRatio = BigDecimal.ZERO;

    @Column(name = "baseline_affected_students", nullable = false)
    @Builder.Default
    private Integer baselineAffectedStudents = 0;

    @Column(name = "baseline_total_students", nullable = false)
    @Builder.Default
    private Integer baselineTotalStudents = 0;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "baseline_media_id")
    private MediaAsset baselineMedia;

    @Column(name = "baseline_revision_id", columnDefinition = "CHAR(36)")
    private String baselineRevisionId;

    @Column(name = "verified_by", columnDefinition = "CHAR(36)")
    private String verifiedBy;

    @Column(name = "verified_at")
    private LocalDateTime verifiedAt;

    @Column(name = "deadline_at")
    private LocalDateTime deadlineAt;

    @Column(name = "grace_until")
    private LocalDateTime graceUntil;

    @Column(name = "moderator_comment", columnDefinition = "TEXT")
    private String moderatorComment;

    @Column(name = "fix_submitted_at")
    private LocalDateTime fixSubmittedAt;

    @Column(name = "fix_note", columnDefinition = "TEXT")
    private String fixNote;

    @Column(name = "fix_supplement_html", columnDefinition = "LONGTEXT")
    private String fixSupplementHtml;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "fix_media_id")
    private MediaAsset fixMedia;

    @Column(name = "fix_revision_id", columnDefinition = "CHAR(36)")
    private String fixRevisionId;

    @Column(name = "remeasure_confused_ratio", precision = 6, scale = 4)
    private BigDecimal remeasureConfusedRatio;

    @Column(name = "remeasure_new_students")
    private Integer remeasureNewStudents;

    @Column(name = "remeasure_note", length = 500)
    private String remeasureNote;

    @Column(name = "resolved_at")
    private LocalDateTime resolvedAt;

    @Column(name = "fast_responder", nullable = false)
    @Builder.Default
    private Boolean fastResponder = false;

    @Column(name = "escalation_level", nullable = false)
    @Builder.Default
    private Integer escalationLevel = 1;

    @Column(name = "penalty_amount", nullable = false, precision = 12, scale = 2)
    @Builder.Default
    private BigDecimal penaltyAmount = BigDecimal.ZERO;

    @Column(name = "penalty_applied", nullable = false)
    @Builder.Default
    private Boolean penaltyApplied = false;

    @Column(name = "shadow_mode_calculated", nullable = false)
    @Builder.Default
    private Boolean shadowModeCalculated = false;

    @Column(name = "penalized_at")
    private LocalDateTime penalizedAt;

    @Column(name = "appeal_reason", columnDefinition = "TEXT")
    private String appealReason;

    @Column(name = "appealed_at")
    private LocalDateTime appealedAt;

    @Column(name = "appeal_decision_note", columnDefinition = "TEXT")
    private String appealDecisionNote;

    @Column(name = "appeal_decided_by", columnDefinition = "CHAR(36)")
    private String appealDecidedBy;

    @Column(name = "appeal_decided_at")
    private LocalDateTime appealDecidedAt;

    @Column(name = "last_reminder_day", nullable = false)
    @Builder.Default
    private Integer lastReminderDay = 0;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PrePersist
    void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        if (createdAt == null) createdAt = now;
        if (updatedAt == null) updatedAt = now;
        if (status == null) status = "PENDING_REVIEW";
        if (escalationLevel == null) escalationLevel = 1;
        if (penaltyAmount == null) penaltyAmount = BigDecimal.ZERO;
        if (penaltyApplied == null) penaltyApplied = false;
        if (shadowModeCalculated == null) shadowModeCalculated = false;
        if (fastResponder == null) fastResponder = false;
        if (lastReminderDay == null) lastReminderDay = 0;
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = LocalDateTime.now();
    }
}
