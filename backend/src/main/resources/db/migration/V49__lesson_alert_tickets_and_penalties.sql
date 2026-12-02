-- ============================================================
-- V49: He thong kiem soat chat luong bai giang video theo cam xuc
-- (Lesson Alert Tickets, Content Revisions, Teacher Penalties & Platform Quality Fund)
-- ============================================================

-- 1. Bang luu lich su phien ban noi dung bai giang (ho tro so sanh & do lai sau sua)
CREATE TABLE content_item_revisions (
    id              CHAR(36)     NOT NULL,
    content_item_id CHAR(36)     NOT NULL,
    version_number  INT          NOT NULL,
    title           VARCHAR(200) NOT NULL,
    video_media_id  CHAR(36)     NULL,
    body_html       LONGTEXT     NULL,
    change_note     VARCHAR(500) NULL,
    edited_by       CHAR(36)     NULL,
    created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_cir_item_version (content_item_id, version_number),
    INDEX idx_cir_item_created (content_item_id, created_at),
    CONSTRAINT fk_cir_item FOREIGN KEY (content_item_id) REFERENCES content_items(id) ON DELETE CASCADE,
    CONSTRAINT fk_cir_media FOREIGN KEY (video_media_id) REFERENCES media_assets(id) ON DELETE SET NULL,
    CONSTRAINT fk_cir_editor FOREIGN KEY (edited_by) REFERENCES users(id) ON DELETE SET NULL
);

ALTER TABLE content_items ADD COLUMN current_revision_id CHAR(36) NULL;
ALTER TABLE learning_sessions ADD COLUMN revision_id CHAR(36) NULL;
CREATE INDEX idx_ls_item_rev_time ON learning_sessions (content_item_id, revision_id, start_time);

-- 2. Trang thai chat luong & bac thang ky luat cua khoa hoc
ALTER TABLE courses ADD COLUMN quality_status VARCHAR(30) NOT NULL DEFAULT 'NORMAL';
ALTER TABLE courses ADD COLUMN quality_badge VARCHAR(40) NULL;
ALTER TABLE courses ADD COLUMN featured_suppressed BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE courses ADD COLUMN enrollment_blocked BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE courses ADD COLUMN overdue_ticket_count INT NOT NULL DEFAULT 0;

-- 3. Ghi nhan giang vien dong y dieu khoan dam bao chat luong & che tai
ALTER TABLE users ADD COLUMN penalty_terms_version VARCHAR(20) NULL;
ALTER TABLE users ADD COLUMN penalty_terms_accepted_at DATETIME NULL;

-- 4. Bang ticket xu ly diem nghen bai giang (gom nhieu doan cua 1 bai vao 1 ticket)
CREATE TABLE lesson_alert_tickets (
    id                        CHAR(36)      NOT NULL,
    content_item_id           CHAR(36)      NOT NULL,
    course_id                 CHAR(36)      NOT NULL,
    teacher_id                CHAR(36)      NOT NULL,
    status                    VARCHAR(30)   NOT NULL DEFAULT 'PENDING_REVIEW',
    segments_json             LONGTEXT      NOT NULL,
    primary_start_sec         INT           NOT NULL DEFAULT 0,
    primary_end_sec           INT           NOT NULL DEFAULT 0,
    baseline_confused_ratio   DECIMAL(6, 4) NOT NULL DEFAULT 0.0000,
    baseline_affected_students INT          NOT NULL DEFAULT 0,
    baseline_total_students   INT           NOT NULL DEFAULT 0,
    baseline_media_id         CHAR(36)      NULL,
    baseline_revision_id      CHAR(36)      NULL,
    verified_by               CHAR(36)      NULL,
    verified_at               DATETIME      NULL,
    deadline_at               DATETIME      NULL,
    grace_until               DATETIME      NULL,
    moderator_comment         TEXT          NULL,
    fix_submitted_at          DATETIME      NULL,
    fix_note                  TEXT          NULL,
    fix_supplement_html       LONGTEXT      NULL,
    fix_media_id              CHAR(36)      NULL,
    fix_revision_id           CHAR(36)      NULL,
    remeasure_confused_ratio  DECIMAL(6, 4) NULL,
    remeasure_new_students    INT           NULL,
    remeasure_note            VARCHAR(500)  NULL,
    resolved_at               DATETIME      NULL,
    fast_responder            BOOLEAN       NOT NULL DEFAULT FALSE,
    escalation_level          INT           NOT NULL DEFAULT 1,
    penalty_amount            DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    penalty_applied           BOOLEAN       NOT NULL DEFAULT FALSE,
    shadow_mode_calculated    BOOLEAN       NOT NULL DEFAULT FALSE,
    penalized_at              DATETIME      NULL,
    appeal_reason             TEXT          NULL,
    appealed_at               DATETIME      NULL,
    appeal_decision_note      TEXT          NULL,
    appeal_decided_by         CHAR(36)      NULL,
    appeal_decided_at         DATETIME      NULL,
    last_reminder_day         INT           NOT NULL DEFAULT 0,
    created_at                DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at                DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    INDEX idx_lat_item_status (content_item_id, status),
    INDEX idx_lat_course_status (course_id, status),
    INDEX idx_lat_teacher_status (teacher_id, status),
    INDEX idx_lat_deadline (status, deadline_at),
    CONSTRAINT fk_lat_item FOREIGN KEY (content_item_id) REFERENCES content_items(id) ON DELETE CASCADE,
    CONSTRAINT fk_lat_course FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
    CONSTRAINT fk_lat_teacher FOREIGN KEY (teacher_id) REFERENCES users(id),
    CONSTRAINT fk_lat_baseline_media FOREIGN KEY (baseline_media_id) REFERENCES media_assets(id) ON DELETE SET NULL,
    CONSTRAINT fk_lat_fix_media FOREIGN KEY (fix_media_id) REFERENCES media_assets(id) ON DELETE SET NULL
);

ALTER TABLE lesson_alerts ADD COLUMN ticket_id CHAR(36) NULL;
CREATE INDEX idx_la_ticket ON lesson_alerts (ticket_id);

-- 5. Lien ket but toan phat (PENALTY) tren so cai vi giang vien & Quy chat luong nen tang
ALTER TABLE teacher_wallet_entries ADD COLUMN ticket_id CHAR(36) NULL;
CREATE INDEX idx_twe_ticket ON teacher_wallet_entries (ticket_id);

CREATE TABLE platform_quality_fund_entries (
    id          CHAR(36)      NOT NULL,
    ticket_id   CHAR(36)      NOT NULL,
    course_id   CHAR(36)      NOT NULL,
    teacher_id  CHAR(36)      NOT NULL,
    amount      DECIMAL(12,2) NOT NULL,
    shadow_mode BOOLEAN       NOT NULL DEFAULT TRUE,
    note        VARCHAR(500)  NULL,
    created_at  DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    INDEX idx_pqf_ticket (ticket_id),
    INDEX idx_pqf_course (course_id),
    CONSTRAINT fk_pqf_ticket FOREIGN KEY (ticket_id) REFERENCES lesson_alert_tickets(id) ON DELETE CASCADE
);
