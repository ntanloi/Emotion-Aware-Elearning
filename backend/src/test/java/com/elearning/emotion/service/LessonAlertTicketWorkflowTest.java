package com.elearning.emotion.service;

import com.elearning.emotion.config.EmotionAlertProperties;
import com.elearning.emotion.config.PenaltyProperties;
import com.elearning.emotion.dto.VideoEmotionTimelineDto;
import com.elearning.emotion.dto.moderation.LessonAlertTicketDto;
import com.elearning.emotion.dto.moderation.SubmitLessonFixRequest;
import com.elearning.emotion.entity.*;
import com.elearning.emotion.repository.*;
import com.elearning.emotion.scheduler.LessonAlertDailyJob;
import com.elearning.emotion.service.emotion.StudentEpisodeAnalyzer;
import com.elearning.emotion.service.realtime.RealtimePublisher;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.SimpleTransactionStatus;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class LessonAlertTicketWorkflowTest {

    @Mock private LessonAlertTicketRepository ticketRepository;
    @Mock private LessonAlertRepository lessonAlertRepository;
    @Mock private ContentItemRepository contentItemRepository;
    @Mock private ContentItemRevisionRepository revisionRepository;
    @Mock private MediaAssetRepository mediaAssetRepository;
    @Mock private UserRepository userRepository;
    @Mock private CourseRepository courseRepository;
    @Mock private RewardEscrowRepository rewardEscrowRepository;
    @Mock private TeacherWalletEntryRepository teacherWalletEntryRepository;
    @Mock private PlatformQualityFundEntryRepository platformQualityFundEntryRepository;
    @Mock private SessionBucketStatsRepository sessionBucketStatsRepository;
    @Mock private AdaptiveSuggestionRepository adaptiveSuggestionRepository;
    @Mock private TeacherDashboardService teacherDashboardService;
    @Mock private NotificationService notificationService;
    @Mock private AuditService auditService;
    @Mock private RealtimePublisher realtimePublisher;
    @Mock private ApplicationEventPublisher eventPublisher;
    @Mock private PlatformTransactionManager txManager;

    private PenaltyProperties penaltyProperties;
    private EmotionAlertProperties alertProperties;
    private ObjectMapper objectMapper;
    private HtmlSanitizerService htmlSanitizerService;
    private ContentRevisionService contentRevisionService;
    private TeacherPenaltyService teacherPenaltyService;
    private LessonAlertRemeasureService remeasureService;
    private LessonAlertTicketService ticketService;
    private SegmentAlertService segmentAlertService;
    private LessonAlertDailyJob dailyJob;

    private User teacher;
    private User moderator;
    private Course course;
    private ContentItem lesson;
    private MediaAsset oldVideo;
    private MediaAsset newVideo;

    @BeforeEach
    void setUp() {
        penaltyProperties = new PenaltyProperties();
        penaltyProperties.setShadowMode(true);
        penaltyProperties.setMinStudents(10);
        penaltyProperties.setDeadlineDays(90);
        penaltyProperties.setGraceDays(7);
        penaltyProperties.setFastResponseDays(30);
        penaltyProperties.setEscrowDeductionPercent(BigDecimal.TEN);
        penaltyProperties.setTermsVersion("v1");

        alertProperties = new EmotionAlertProperties();
        alertProperties.setIgnoreWarmupSeconds(60);
        alertProperties.setMinValidSamplesPerBucket(3);

        objectMapper = new ObjectMapper();
        htmlSanitizerService = new HtmlSanitizerService();
        contentRevisionService = new ContentRevisionService(revisionRepository, contentItemRepository, userRepository);
        StudentEpisodeAnalyzer episodeAnalyzer = new StudentEpisodeAnalyzer(alertProperties);

        teacherPenaltyService = new TeacherPenaltyService(
                ticketRepository,
                courseRepository,
                rewardEscrowRepository,
                teacherWalletEntryRepository,
                platformQualityFundEntryRepository,
                userRepository,
                penaltyProperties,
                notificationService,
                auditService,
                realtimePublisher
        );

        remeasureService = new LessonAlertRemeasureService(
                sessionBucketStatsRepository,
                ticketRepository,
                lessonAlertRepository,
                episodeAnalyzer,
                alertProperties,
                penaltyProperties,
                teacherPenaltyService,
                notificationService,
                realtimePublisher,
                objectMapper
        );

        ticketService = new LessonAlertTicketService(
                ticketRepository,
                lessonAlertRepository,
                contentItemRepository,
                revisionRepository,
                mediaAssetRepository,
                userRepository,
                contentRevisionService,
                htmlSanitizerService,
                teacherDashboardService,
                remeasureService,
                teacherPenaltyService,
                penaltyProperties,
                notificationService,
                auditService,
                realtimePublisher,
                objectMapper
        );

        segmentAlertService = new SegmentAlertService(
                contentItemRepository,
                sessionBucketStatsRepository,
                lessonAlertRepository,
                adaptiveSuggestionRepository,
                notificationService,
                alertProperties,
                eventPublisher,
                episodeAnalyzer,
                txManager
        );
        ReflectionTestUtils.setField(segmentAlertService, "lessonAlertTicketService", ticketService);
        ReflectionTestUtils.setField(segmentAlertService, "penaltyProperties", penaltyProperties);

        dailyJob = new LessonAlertDailyJob(
                ticketRepository,
                remeasureService,
                teacherPenaltyService,
                penaltyProperties,
                notificationService,
                realtimePublisher,
                txManager
        );

        teacher = User.builder().id("teacher-0001").fullName("Giảng viên A").role("TEACHER").build();
        moderator = User.builder().id("mod-00000001").fullName("Kiểm duyệt viên").role("MODERATOR").build();

        oldVideo = MediaAsset.builder().id("media-old-1").type("VIDEO").url("https://cdn.example/old.mp4").build();
        newVideo = MediaAsset.builder().id("media-new-2").type("VIDEO").url("https://cdn.example/new.mp4").build();

        course = Course.builder()
                .id("course-00001")
                .teacher(teacher)
                .title("TOEIC Listening Intensive")
                .status("PUBLISHED")
                .build();

        lesson = ContentItem.builder()
                .id("lesson-00001")
                .course(course)
                .type("VIDEO_LECTURE")
                .sectionCode("PART1")
                .title("Chiến lược nghe tranh Part 1")
                .videoMedia(oldVideo)
                .currentRevisionId("rev-base-001")
                .build();
    }

    @Test
    @DisplayName("GĐ 0: Chặn giảng viên tự Dismiss/Resolve cảnh báo HIGH + CONFUSED có >= 10 học viên")
    void gd0_blocksTeacherDismissOnHighConfusedTenPlusStudents() {
        LessonAlert highConfused10 = LessonAlert.builder()
                .id("alert-1")
                .contentItem(lesson)
                .severity("HIGH")
                .dominantState("CONFUSED")
                .nStudents(10)
                .negativeRatio(new BigDecimal("0.6000"))
                .startSec(120)
                .endSec(180)
                .status("OPEN")
                .build();

        LessonAlert bored15 = LessonAlert.builder()
                .id("alert-2")
                .contentItem(lesson)
                .severity("HIGH")
                .dominantState("BORED")
                .nStudents(15)
                .negativeRatio(new BigDecimal("0.5000"))
                .startSec(200)
                .endSec(240)
                .status("OPEN")
                .build();

        when(lessonAlertRepository.findById("alert-1")).thenReturn(Optional.of(highConfused10));
        when(lessonAlertRepository.findById("alert-2")).thenReturn(Optional.of(bored15));
        when(lessonAlertRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        assertThrows(IllegalStateException.class,
                () -> segmentAlertService.updateAlertStatus("teacher-0001", "alert-1", "DISMISSED"));
        assertThrows(IllegalStateException.class,
                () -> segmentAlertService.updateAlertStatus("teacher-0001", "alert-1", "RESOLVED"));

        var dismissedBored = segmentAlertService.updateAlertStatus("teacher-0001", "alert-2", "DISMISSED");
        assertEquals("DISMISSED", dismissedBored.status());
    }

    @Test
    @DisplayName("GĐ 1: Gom nhiều đoạn HIGH + CONFUSED + >=10 HV cùng bài vào 1 ticket và bỏ qua BORED / <10 HV")
    void gd1_syncTicketsForLessonAggregatesEligibleSegmentsOnly() {
        LessonAlert seg1 = LessonAlert.builder()
                .id("a1").contentItem(lesson).startSec(120).endSec(150)
                .severity("HIGH").dominantState("CONFUSED").nStudents(12).affectedStudents(6)
                .negativeRatio(new BigDecimal("0.5000")).status("OPEN").build();
        LessonAlert seg2 = LessonAlert.builder()
                .id("a2").contentItem(lesson).startSec(300).endSec(340)
                .severity("HIGH").dominantState("CONFUSED").nStudents(10).affectedStudents(7)
                .negativeRatio(new BigDecimal("0.7000")).status("OPEN").build();
        LessonAlert bored = LessonAlert.builder()
                .id("a3").contentItem(lesson).startSec(400).endSec(430)
                .severity("HIGH").dominantState("BORED").nStudents(20).affectedStudents(12)
                .negativeRatio(new BigDecimal("0.6000")).status("OPEN").build();
        LessonAlert smallSample = LessonAlert.builder()
                .id("a4").contentItem(lesson).startSec(500).endSec(530)
                .severity("HIGH").dominantState("CONFUSED").nStudents(8).affectedStudents(5)
                .negativeRatio(new BigDecimal("0.6250")).status("OPEN").build();

        when(lessonAlertRepository.findByContentItemIdAndStatusIn(eq("lesson-00001"), anyList()))
                .thenReturn(List.of(seg2, seg1, bored, smallSample));
        when(ticketRepository.findFirstByContentItemIdAndStatusInOrderByCreatedAtDesc(eq("lesson-00001"), anyList()))
                .thenReturn(Optional.empty());
        when(revisionRepository.findById("rev-base-001")).thenReturn(Optional.of(
                ContentItemRevision.builder().id("rev-base-001").contentItem(lesson).versionNumber(1).title(lesson.getTitle()).build()
        ));
        when(ticketRepository.save(any())).thenAnswer(inv -> {
            LessonAlertTicket t = inv.getArgument(0);
            if (t.getId() == null) t.setId("ticket-agg-001");
            return t;
        });

        ticketService.syncTicketsForLesson(lesson);

        ArgumentCaptor<LessonAlertTicket> captor = ArgumentCaptor.forClass(LessonAlertTicket.class);
        verify(ticketRepository).save(captor.capture());
        LessonAlertTicket saved = captor.getValue();
        assertEquals("PENDING_REVIEW", saved.getStatus());
        assertEquals(300, saved.getPrimaryStartSec());
        assertEquals(340, saved.getPrimaryEndSec());
        assertEquals(0, new BigDecimal("0.7000").compareTo(saved.getBaselineConfusedRatio()));
        assertEquals("ticket-agg-001", seg1.getTicketId());
        assertEquals("ticket-agg-001", seg2.getTicketId());
        assertNull(bored.getTicketId());
        assertNull(smallSample.getTicketId());
    }

    @Test
    @DisplayName("GĐ 1 Quyền riêng tư: Kiểm duyệt viên xem chi tiết/timeline đều ghi AuditLog và không lộ ID học viên")
    void gd1_privacyAuditLogsRecordedWithoutStudentIds() {
        LessonAlertTicket ticket = LessonAlertTicket.builder()
                .id("ticket-priv-001").contentItem(lesson).course(course).teacher(teacher)
                .status("PENDING_REVIEW").segmentsJson("[]").build();

        when(ticketRepository.findById("ticket-priv-001")).thenReturn(Optional.of(ticket));
        when(userRepository.findById("mod-00000001")).thenReturn(Optional.of(moderator));
        when(revisionRepository.findByContentItemIdOrderByVersionNumberDesc("lesson-00001")).thenReturn(List.of());
        when(teacherDashboardService.getVideoEmotionTimeline("teacher-0001", "lesson-00001", null))
                .thenReturn(new VideoEmotionTimelineDto("lesson-00001", lesson.getTitle(), null, 300, 12, List.of()));

        ticketService.getDetailForModerator("mod-00000001", "ticket-priv-001");
        ticketService.getTimelineForModerator("mod-00000001", "ticket-priv-001");

        verify(auditService).log(eq(moderator), eq("VIEW_LESSON_ALERT_TICKET"), eq("LESSON_ALERT_TICKET"), eq("ticket-priv-001"), argThat(s -> s.contains("AGGREGATED_ONLY")));
        verify(auditService).log(eq(moderator), eq("VIEW_LESSON_EMOTION_TIMELINE"), eq("LESSON_ALERT_TICKET"), eq("ticket-priv-001"), argThat(s -> s.contains("NO_STUDENT_ID_EXPOSED")));
    }

    @Test
    @DisplayName("GĐ 2: Xác minh ticket giao hạn 90 ngày, kiểm tra đồng ý điều khoản và Lớp 1 bắt buộc thay đổi thật")
    void gd2_verifyStarts90DayDeadlineAndSubmitFixEnforcesConsentAndRealChange() {
        LessonAlertTicket ticket = LessonAlertTicket.builder()
                .id("ticket-gd2-001").contentItem(lesson).course(course).teacher(teacher)
                .status("PENDING_REVIEW").segmentsJson("[]")
                .baselineMedia(oldVideo).baselineRevisionId("rev-base-001").build();

        when(ticketRepository.findById("ticket-gd2-001")).thenReturn(Optional.of(ticket));
        when(userRepository.findById("mod-00000001")).thenReturn(Optional.of(moderator));
        when(userRepository.findById("teacher-0001")).thenReturn(Optional.of(teacher));
        when(ticketRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(revisionRepository.findByContentItemIdOrderByVersionNumberDesc("lesson-00001")).thenReturn(List.of());

        LessonAlertTicketDto assigned = ticketService.verifyTicket("mod-00000001", "ticket-gd2-001", true, "Đoạn phát âm nói quá nhanh");
        assertEquals("ASSIGNED", assigned.status());
        assertNotNull(assigned.deadlineAt());
        assertNotNull(assigned.graceUntil());
        assertTrue(assigned.daysRemaining() >= 89 && assigned.daysRemaining() <= 90);

        // Chưa đồng ý điều khoản + acceptTerms=false -> chặn
        assertThrows(IllegalStateException.class, () -> ticketService.submitFix(
                "teacher-0001", "ticket-gd2-001", new SubmitLessonFixRequest("media-new-2", null, "Sửa", false)));

        // Đồng ý điều khoản nhưng không đổi video và không bổ trợ -> chặn Lớp 1 (chống sửa hình thức)
        teacher.setPenaltyTermsVersion("v1");
        teacher.setPenaltyTermsAcceptedAt(LocalDateTime.now());
        assertThrows(IllegalArgumentException.class, () -> ticketService.submitFix(
                "teacher-0001", "ticket-gd2-001", new SubmitLessonFixRequest(null, "   ", "Chỉ sửa tên", true)));

        // Đổi video mới thành công -> tạo revision mới & FIX_SUBMITTED
        when(mediaAssetRepository.findById("media-new-2")).thenReturn(Optional.of(newVideo));
        when(contentItemRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(revisionRepository.findFirstByContentItemIdOrderByVersionNumberDesc("lesson-00001")).thenReturn(Optional.of(
                ContentItemRevision.builder().id("rev-base-001").contentItem(lesson).versionNumber(1).title(lesson.getTitle()).videoMedia(oldVideo).build()
        ));
        when(revisionRepository.save(any())).thenAnswer(inv -> {
            ContentItemRevision rev = inv.getArgument(0);
            if (rev.getId() == null) rev.setId("rev-fix-002");
            return rev;
        });

        LessonAlertTicketDto submitted = ticketService.submitFix(
                "teacher-0001", "ticket-gd2-001",
                new SubmitLessonFixRequest("media-new-2", "<p>Ví dụ minh họa chậm</p>", "Quay lại đoạn 02:00", true));

        assertEquals("FIX_SUBMITTED", submitted.status());
        assertEquals("rev-fix-002", submitted.fixRevisionId());
        assertEquals("media-new-2", submitted.fixMediaId());
        verify(realtimePublisher).publishToRole(eq("MODERATOR"), eq("lesson-alert-ticket"), anyMap());
    }

    @Test
    @DisplayName("GĐ 3: Đo lại đạt chuẩn khi >=10 HV mới và bối rối < 0.30 (kèm huy hiệu Phản hồi nhanh), thiếu dữ liệu không phạt")
    void gd3_remeasurePassesWithTenStudentsOrFallsBackToManualWithoutPenalty() {
        String segJson = "[{\"startSec\":120,\"endSec\":150}]";
        LessonAlertTicket ticket = LessonAlertTicket.builder()
                .id("ticket-gd3-001").contentItem(lesson).course(course).teacher(teacher)
                .status("FIX_SUBMITTED").segmentsJson(segJson)
                .baselineConfusedRatio(new BigDecimal("0.6000"))
                .verifiedAt(LocalDateTime.now().minusDays(10))
                .deadlineAt(LocalDateTime.now().plusDays(80))
                .fixSubmittedAt(LocalDateTime.now().minusDays(2))
                .fixRevisionId("rev-fix-002")
                .build();

        // Trường hợp 1: Chỉ có 4 học viên mới sau hạn -> không đủ mẫu, giữ để KDV quyết định thủ công, KHÔNG phạt
        ticket.setDeadlineAt(LocalDateTime.now().minusDays(1));
        List<SessionBucketStatsRepository.StudentBucketRow> fourStudents = new ArrayList<>();
        for (int i = 1; i <= 4; i++) {
            fourStudents.add(row("stu-" + i, 12, 5, 4, 0, 0));
            fourStudents.add(row("stu-" + i, 13, 5, 4, 0, 0));
        }
        when(sessionBucketStatsRepository.findStudentBucketsAfterFix(eq("lesson-00001"), eq("rev-fix-002"), any(), eq("teacher-0001")))
                .thenReturn(fourStudents);
        when(ticketRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        var insufficient = remeasureService.evaluateFixSubmittedTicket(ticket);
        assertEquals("FIX_SUBMITTED", insufficient.status());
        assertEquals(4, insufficient.newStudentsCount());
        assertTrue(insufficient.note().contains("không phạt tự động"));
        verify(teacherWalletEntryRepository, never()).save(any());

        // Trường hợp 2: Đủ 10 học viên mới, chỉ 2 người bối rối (20% < 30%) -> RESOLVED + FAST_RESPONDER
        ticket.setDeadlineAt(LocalDateTime.now().plusDays(80));
        List<SessionBucketStatsRepository.StudentBucketRow> tenStudents = new ArrayList<>();
        for (int i = 1; i <= 10; i++) {
            long confused = i <= 2 ? 5 : 0; // 2/10 = 0.20
            tenStudents.add(row("stu-new-" + i, 12, 5, confused, 0, 0));
            tenStudents.add(row("stu-new-" + i, 13, 5, confused, 0, 0));
        }
        when(sessionBucketStatsRepository.findStudentBucketsAfterFix(eq("lesson-00001"), eq("rev-fix-002"), any(), eq("teacher-0001")))
                .thenReturn(tenStudents);
        when(courseRepository.findById("course-00001")).thenReturn(Optional.of(course));
        when(ticketRepository.countOverdueOrPenalizedByCourseId("course-00001")).thenReturn(0L);
        when(courseRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        var passed = remeasureService.evaluateFixSubmittedTicket(ticket);
        assertEquals("RESOLVED", passed.status());
        assertEquals(10, passed.newStudentsCount());
        assertEquals(0.20, passed.newConfusedRatio(), 0.001);
        assertTrue(Boolean.TRUE.equals(ticket.getFastResponder()));
        assertEquals("FAST_RESPONDER", course.getQualityBadge());
    }

    @Test
    @DisplayName("GĐ 3: Job hằng ngày gửi nhắc nhở ở mốc 30/60/80/87 và chuyển OVERDUE sau 90 ngày")
    void gd3_dailyJobSendsMilestonesAndMarksOverdue() {
        LessonAlertTicket day30Ticket = LessonAlertTicket.builder()
                .id("tk-day30-001").contentItem(lesson).course(course).teacher(teacher)
                .status("ASSIGNED").segmentsJson("[]").lastReminderDay(0)
                .verifiedAt(LocalDateTime.now().minusDays(30))
                .deadlineAt(LocalDateTime.now().plusDays(60))
                .graceUntil(LocalDateTime.now().plusDays(67))
                .build();

        LessonAlertTicket expiredTicket = LessonAlertTicket.builder()
                .id("tk-expir-001").contentItem(lesson).course(course).teacher(teacher)
                .status("ASSIGNED").segmentsJson("[]").lastReminderDay(87)
                .verifiedAt(LocalDateTime.now().minusDays(91))
                .deadlineAt(LocalDateTime.now().minusDays(1))
                .build();

        when(txManager.getTransaction(any())).thenReturn(new SimpleTransactionStatus());
        when(ticketRepository.findByStatusIn(List.of("FIX_SUBMITTED"))).thenReturn(List.of());
        when(ticketRepository.findByStatusIn(List.of("ASSIGNED", "REOPENED"))).thenReturn(List.of(day30Ticket, expiredTicket));
        when(ticketRepository.findByStatusIn(List.of("OVERDUE"))).thenReturn(List.of());
        when(ticketRepository.findById("tk-day30-001")).thenReturn(Optional.of(day30Ticket));
        when(ticketRepository.findById("tk-expir-001")).thenReturn(Optional.of(expiredTicket));
        when(ticketRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        dailyJob.processDailyTickets();

        assertEquals(30, day30Ticket.getLastReminderDay());
        verify(notificationService).send(eq("teacher-0001"), anyString(), contains("Mốc ngày 30/90"), eq("TICKET_REMINDER"), eq("tk-day30-001"), anyString());

        assertEquals("OVERDUE", expiredTicket.getStatus());
        assertNotNull(expiredTicket.getGraceUntil());
        verify(notificationService).send(eq("teacher-0001"), anyString(), contains("quá hạn"), eq("TICKET_OVERDUE"), eq("tk-expir-001"), anyString());
    }

    @Test
    @DisplayName("GĐ 4 & GĐ 5: Shadow Mode chỉ mô phỏng không trừ ví thật; Tắt Shadow Mode trừ 10% escrow bậc thang & hoàn tiền khi kháng nghị đạt")
    void gd4And5_shadowModeVsRealEscalatingPenaltiesAndAppealReversal() {
        LessonAlertTicket ticket1 = LessonAlertTicket.builder()
                .id("tk-pen-0001").contentItem(lesson).course(course).teacher(teacher)
                .status("OVERDUE").segmentsJson("[]").build();

        when(courseRepository.findById("course-00001")).thenReturn(Optional.of(course));
        when(courseRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(rewardEscrowRepository.sumHoldingByCourseId("course-00001")).thenReturn(new BigDecimal("500000"));
        when(ticketRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        // 1. GĐ 5 Shadow Mode ON -> chỉ tính mô phỏng 50,000đ, KHÔNG ghi ví giảng viên
        when(ticketRepository.countOverdueOrPenalizedByCourseId("course-00001")).thenReturn(1L);
        teacherPenaltyService.applyOverdueEscalation(ticket1);

        assertTrue(Boolean.TRUE.equals(ticket1.getShadowModeCalculated()));
        assertFalse(Boolean.TRUE.equals(ticket1.getPenaltyApplied()));
        assertEquals(0, new BigDecimal("50000").compareTo(ticket1.getPenaltyAmount()));
        verify(teacherWalletEntryRepository, never()).save(any());
        verify(platformQualityFundEntryRepository).save(argThat(e -> Boolean.TRUE.equals(e.getShadowMode()) && new BigDecimal("50000").compareTo(e.getAmount()) == 0));

        // 2. Tắt Shadow Mode -> Mức 2: Trừ 10% (50,000đ) vào PENALTY âm và gắn nhãn IMPROVING
        penaltyProperties.setShadowMode(false);
        when(platformQualityFundEntryRepository.existsByTicketIdAndShadowModeFalse("tk-pen-0001")).thenReturn(false);

        teacherPenaltyService.applyOverdueEscalation(ticket1);

        assertEquals("PENALIZED", ticket1.getStatus());
        assertTrue(Boolean.TRUE.equals(ticket1.getPenaltyApplied()));
        assertEquals("IMPROVING", course.getQualityBadge());
        assertFalse(Boolean.TRUE.equals(course.getEnrollmentBlocked()));
        verify(teacherWalletEntryRepository).save(argThat(w ->
                "PENALTY".equals(w.getType()) && new BigDecimal("-50000").compareTo(w.getAmount()) == 0));

        // 3. Ticket thứ 2 quá hạn -> Mức 3: Mất huy hiệu, ẩn đề xuất (featuredSuppressed), khóa nhận HV mới (enrollmentBlocked)
        LessonAlertTicket ticket2 = LessonAlertTicket.builder()
                .id("tk-pen-0002").contentItem(lesson).course(course).teacher(teacher)
                .status("OVERDUE").segmentsJson("[]").build();
        when(ticketRepository.countOverdueOrPenalizedByCourseId("course-00001")).thenReturn(2L);
        when(platformQualityFundEntryRepository.existsByTicketIdAndShadowModeFalse("tk-pen-0002")).thenReturn(false);

        teacherPenaltyService.applyOverdueEscalation(ticket2);

        assertEquals(3, ticket2.getEscalationLevel());
        assertNull(course.getQualityBadge());
        assertTrue(Boolean.TRUE.equals(course.getFeaturedSuppressed()));
        assertTrue(Boolean.TRUE.equals(course.getEnrollmentBlocked()));

        // 4. Giảng viên kháng nghị ticket1 & KDV chấp nhận -> Hoàn tiền +50,000đ & ghi AuditLog
        when(ticketRepository.findById("tk-pen-0001")).thenReturn(Optional.of(ticket1));
        when(userRepository.findById("teacher-0001")).thenReturn(Optional.of(teacher));
        when(userRepository.findById("mod-00000001")).thenReturn(Optional.of(moderator));
        when(lessonAlertRepository.findAll()).thenReturn(List.of());

        ticketService.submitAppeal("teacher-0001", "tk-pen-0001", "Kiến thức Part 1 bẫy ngữ âm vốn khó");
        assertEquals("APPEALED", ticket1.getStatus());

        when(ticketRepository.countOverdueOrPenalizedByCourseId("course-00001")).thenReturn(0L);
        ticketService.resolveAppeal("mod-00000001", "tk-pen-0001", true, "Lý do hợp lý, hoàn phạt");

        assertEquals("APPEAL_ACCEPTED", ticket1.getStatus());
        assertFalse(Boolean.TRUE.equals(ticket1.getPenaltyApplied()));
        assertFalse(Boolean.TRUE.equals(course.getEnrollmentBlocked()));
        verify(teacherWalletEntryRepository).save(argThat(w ->
                "PENALTY".equals(w.getType()) && new BigDecimal("50000").compareTo(w.getAmount()) == 0));
        verify(auditService).log(eq(moderator), eq("APPEAL_ACCEPTED"), eq("LESSON_ALERT_TICKET"), eq("tk-pen-0001"), anyString());
    }

    private SessionBucketStatsRepository.StudentBucketRow row(
            String userId, int bucketIndex, long total, long confused, long bored, long noFace) {
        return new SessionBucketStatsRepository.StudentBucketRow() {
            @Override public String getUserId() { return userId; }
            @Override public Integer getBucketIndex() { return bucketIndex; }
            @Override public Long getTotal() { return total; }
            @Override public Long getConfused() { return confused; }
            @Override public Long getBored() { return bored; }
            @Override public Long getNoFace() { return noFace; }
        };
    }
}
