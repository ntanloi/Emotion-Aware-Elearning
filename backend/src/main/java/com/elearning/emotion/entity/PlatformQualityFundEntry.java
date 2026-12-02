package com.elearning.emotion.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.UuidGenerator;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "platform_quality_fund_entries")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PlatformQualityFundEntry {

    @Id
    @UuidGenerator
    @Column(columnDefinition = "CHAR(36)")
    private String id;

    @Column(name = "ticket_id", columnDefinition = "CHAR(36)", nullable = false)
    private String ticketId;

    @Column(name = "course_id", columnDefinition = "CHAR(36)", nullable = false)
    private String courseId;

    @Column(name = "teacher_id", columnDefinition = "CHAR(36)", nullable = false)
    private String teacherId;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal amount;

    @Column(name = "shadow_mode", nullable = false)
    @Builder.Default
    private Boolean shadowMode = false;

    @Column(length = 500)
    private String note;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    void onCreate() {
        if (createdAt == null) createdAt = LocalDateTime.now();
    }
}
