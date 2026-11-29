package com.elearning.emotion.service.report;

import com.elearning.emotion.config.RewardProperties;
import com.elearning.emotion.dto.EmotionBatchFramesRequest;
import com.elearning.emotion.dto.report.StudentLessonEmotionDetailDto;
import com.elearning.emotion.dto.report.StudentLessonEmotionSummaryDto;
import com.elearning.emotion.dto.report.StudentReportOverviewDto;
import com.elearning.emotion.entity.*;
import com.elearning.emotion.repository.*;
import com.elearning.emotion.repository.SessionBucketStatsRepository.BucketAggProjection;
import com.elearning.emotion.repository.SessionBucketStatsRepository.SessionTotalsProjection;
import com.elearning.emotion.service.AdaptiveSuggestionService;
import com.elearning.emotion.service.CourseAccessService;
import com.elearning.emotion.service.EmotionIngestService;
import com.elearning.emotion.service.LearningSessionService;
import com.elearning.emotion.service.VideoViewAttemptService;
import com.elearning.emotion.service.emotion.EmotionLogWriter;
import com.elearning.emotion.service.emotion.EmotionRecognitionClient;
import com.elearning.emotion.service.emotion.FaceLostTracker;
import com.elearning.emotion.service.emotion.SessionSlidingWindowCache;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class StudentEmotionReportFilteringTest {

    @Mock private LearningSessionRepository learningSessionRepository;
    @Mock private AttemptRepository attemptRepository;
    @Mock private AttemptAnswerRepository attemptAnswerRepository;
    @Mock private AnswerOptionRepository answerOptionRepository;
    @Mock private EnrollmentRepository enrollmentRepository;
    @Mock private SessionBucketStatsRepository sessionBucketStatsRepository;
    @Mock private AdaptiveSuggestionRepository adaptiveSuggestionRepository;
    @Mock private ContentItemRepository contentItemRepository;
    @Mock private FlashcardProgressRepository flashcardProgressRepository;
    @Mock private VocabSetItemRepository vocabSetItemRepository;
    @Mock private VocabExampleRepository vocabExampleRepository;

    @Mock private UserRepository userRepository;
    @Mock private EmotionLogRepository emotionLogRepository;
    @Mock private CourseAccessService courseAccessService;
    @Mock private SessionSlidingWindowCache slidingWindowCache;
    @Mock private ApplicationEventPublisher eventPublisher;
    @Mock private RewardProperties rewardProps;
    @Mock private VideoViewAttemptService attemptService;
    @Mock private FaceLostTracker faceLostTracker;
    @Mock private VideoViewAttemptRepository attemptRepo;
    @Mock private EmotionLogWriter emotionLogWriter;

    @Mock private EmotionRecognitionClient emotionRecognitionClient;
    @Mock private AiModelRepository aiModelRepository;
    @Mock private AdaptiveSuggestionService adaptiveSuggestionService;

    private ReportCalculationService reportCalculationService;
    private StudentReportService studentReportService;
    private LearningSessionService learningSessionService;
    private EmotionIngestService emotionIngestService;

    @BeforeEach
    void setUp() {
        reportCalculationService = new ReportCalculationService();
        studentReportService = new StudentReportService(
                learningSessionRepository,
                attemptRepository,
                attemptAnswerRepository,
                answerOptionRepository,
                enrollmentRepository,
                sessionBucketStatsRepository,
                adaptiveSuggestionRepository,
                contentItemRepository,
                reportCalculationService,
                flashcardProgressRepository,
                vocabSetItemRepository,
                vocabExampleRepository
        );
        learningSessionService = new LearningSessionService(
                learningSessionRepository,
                contentItemRepository,
                userRepository,
                emotionLogRepository,
                enrollmentRepository,
                courseAccessService,
                adaptiveSuggestionRepository,
                sessionBucketStatsRepository,
                reportCalculationService,
                slidingWindowCache,
                eventPublisher,
                rewardProps,
                attemptService,
                faceLostTracker,
                attemptRepo,
                emotionLogWriter
        );
        emotionIngestService = new EmotionIngestService(
                emotionRecognitionClient,
                emotionLogRepository,
                learningSessionRepository,
                aiModelRepository,
                adaptiveSuggestionService,
                slidingWindowCache,
                emotionLogWriter,
                faceLostTracker,
                rewardProps,
                attemptService,
                learningSessionService
        );
    }

    @Test
    void testGetLessonEmotionSummaries_ExcludesNonCameraSessionsAndAvoidsMixingOldEmotionStats() {
        String userId = "u-1";
        User user = User.builder().id(userId).build();
        Course course = Course.builder().id("c-1").title("Complete TOEIC").build();
        ContentItem lesson = ContentItem.builder()
                .id("ci-1")
                .title("Video bài giảng: Lý thuyết")
                .sectionCode("GRAMMAR")
                .course(course)
                .build();

        LocalDateTime camOnTime = LocalDateTime.now().minusDays(6);
        LocalDateTime camOffTime = LocalDateTime.now();

        LearningSession camOnSession = LearningSession.builder()
                .id("sess-cam-on")
                .user(user)
                .contentItem(lesson)
                .hasCameraPermission(true)
                .cameraChoice("ON")
                .status("FINISHED")
                .startTime(camOnTime)
                .endTime(camOnTime.plusMinutes(10))
                .activeSeconds(600)
                .focusScore(80.0f)
                .build();

        LearningSession camOffSession = LearningSession.builder()
                .id("sess-cam-off")
                .user(user)
                .contentItem(lesson)
                .hasCameraPermission(false)
                .cameraChoice("OFF")
                .status("FINISHED")
                .startTime(camOffTime)
                .endTime(camOffTime.plusMinutes(15))
                .activeSeconds(900)
                .focusScore(null)
                .build();

        when(learningSessionRepository.findByUserIdAndStartTimeBetweenOrderByStartTimeDesc(eq(userId), any(), any()))
                .thenReturn(List.of(camOffSession, camOnSession));

        BucketAggProjection bucket = mock(BucketAggProjection.class);
        when(bucket.getTotalSamples()).thenReturn(40L);
        when(bucket.getEngagedCount()).thenReturn(24L);
        when(bucket.getInterestedCount()).thenReturn(8L);
        when(bucket.getNeutralCount()).thenReturn(6L);
        when(bucket.getConfusedCount()).thenReturn(2L);
        when(bucket.getBoredCount()).thenReturn(0L);
        when(bucket.getNoFaceCount()).thenReturn(0L);

        when(sessionBucketStatsRepository.aggregateBySessionIdIn(List.of("sess-cam-on")))
                .thenReturn(List.of(bucket));
        when(adaptiveSuggestionRepository.findBySessionIdIn(List.of("sess-cam-on")))
                .thenReturn(List.of());

        List<StudentLessonEmotionSummaryDto> summaries = studentReportService.getLessonEmotionSummaries(userId, 30, null);

        assertEquals(1, summaries.size());
        StudentLessonEmotionSummaryDto dto = summaries.get(0);
        // Chi lay thoi luong va thoi diem cua phien co bat cam (10 phut), KHONG lay thoi gian cua phien tat cam ngay hom nay
        assertEquals(600L, dto.totalActiveSeconds());
        assertEquals(1, dto.totalSessionsCount());
        assertEquals(80.0, dto.focusScore());
        assertFalse(dto.lastStudiedAt().isBlank());

        verify(sessionBucketStatsRepository).aggregateBySessionIdIn(List.of("sess-cam-on"));
        verify(sessionBucketStatsRepository, never()).aggregateByUserIdAndContentItemId(any(), any());
    }

    @Test
    void testGetLessonEmotionSummaries_OnlyNonCameraSessions_ReturnsEmptyList() {
        String userId = "u-1";
        User user = User.builder().id(userId).build();
        Course course = Course.builder().id("c-1").title("Complete TOEIC").build();
        ContentItem lesson = ContentItem.builder()
                .id("ci-1")
                .title("Video bài giảng: Lý thuyết")
                .sectionCode("GRAMMAR")
                .course(course)
                .build();

        LearningSession camOffSession = LearningSession.builder()
                .id("sess-cam-off")
                .user(user)
                .contentItem(lesson)
                .hasCameraPermission(false)
                .cameraChoice("OFF")
                .status("FINISHED")
                .startTime(LocalDateTime.now())
                .activeSeconds(900)
                .build();

        when(learningSessionRepository.findByUserIdAndStartTimeBetweenOrderByStartTimeDesc(eq(userId), any(), any()))
                .thenReturn(List.of(camOffSession));

        List<StudentLessonEmotionSummaryDto> summaries = studentReportService.getLessonEmotionSummaries(userId, 30, null);
        assertTrue(summaries.isEmpty());
    }

    @Test
    void testGetOverview_IncludesNonCameraStudyTimeButExcludesLegacyZeroFocusFromAvgFocus() {
        String userId = "u-1";
        User user = User.builder().id(userId).build();
        Course course = Course.builder().id("c-1").title("Complete TOEIC").build();
        ContentItem lesson = ContentItem.builder().id("ci-1").title("Lesson 1").course(course).build();

        LocalDateTime now = LocalDateTime.now();
        LearningSession camOnSession = LearningSession.builder()
                .id("s-1").user(user).contentItem(lesson)
                .hasCameraPermission(true).status("FINISHED")
                .startTime(now).activeSeconds(300).focusScore(80.0f)
                .build();
        LearningSession legacyCamOffZero = LearningSession.builder()
                .id("s-2").user(user).contentItem(lesson)
                .hasCameraPermission(false).status("FINISHED")
                .startTime(now).activeSeconds(900).focusScore(0.0f)
                .build();

        when(learningSessionRepository.findByUserIdAndStartTimeBetweenOrderByStartTimeDesc(eq(userId), any(), any()))
                .thenReturn(List.of(camOnSession, legacyCamOffZero));
        when(attemptRepository.findByUserIdAndSubmittedAtBetweenOrderBySubmittedAtDesc(eq(userId), any(), any()))
                .thenReturn(List.of());
        when(enrollmentRepository.findByUserId(userId)).thenReturn(List.of());

        StudentReportOverviewDto overview = studentReportService.getOverview(userId, 30, null);

        assertEquals(1200L, overview.kpi().totalStudySeconds());
        assertEquals(2, overview.kpi().totalSessions());
        assertEquals(80.0, overview.kpi().avgFocusScore());
    }

    @Test
    void testFinishSessionWithoutCamera_SetsFocusScoreNull() {
        String userId = "u-1";
        User user = User.builder().id(userId).build();
        ContentItem lesson = ContentItem.builder().id("ci-1").title("Lesson 1").build();
        LearningSession camOff = LearningSession.builder()
                .id("sess-off").user(user).contentItem(lesson)
                .hasCameraPermission(false).cameraChoice("OFF")
                .status("LEARNING").startTime(LocalDateTime.now().minusMinutes(5))
                .build();

        when(learningSessionRepository.findById("sess-off")).thenReturn(Optional.of(camOff));
        when(learningSessionRepository.save(any(LearningSession.class))).thenAnswer(inv -> inv.getArgument(0));

        LearningSession finished = learningSessionService.finish("sess-off", false, userId);

        assertNull(finished.getFocusScore());
        verify(sessionBucketStatsRepository, never()).getTotalsBySessionId(any());
    }

    @Test
    void testFinishSessionWithCamera_ComputesFocusScoreFromBuckets() {
        String userId = "u-1";
        User user = User.builder().id(userId).build();
        ContentItem lesson = ContentItem.builder().id("ci-1").title("Lesson 1").build();
        LearningSession camOn = LearningSession.builder()
                .id("sess-on").user(user).contentItem(lesson)
                .hasCameraPermission(true).cameraChoice("ON")
                .status("LEARNING").startTime(LocalDateTime.now().minusMinutes(5))
                .build();

        SessionTotalsProjection totals = mock(SessionTotalsProjection.class);
        when(totals.getTotal()).thenReturn(40L);
        when(totals.getEngaged()).thenReturn(30L);
        when(totals.getInterested()).thenReturn(6L);
        when(totals.getNeutral()).thenReturn(4L);
        when(totals.getConfused()).thenReturn(0L);
        when(totals.getBored()).thenReturn(0L);
        when(totals.getNoFace()).thenReturn(0L);

        when(learningSessionRepository.findById("sess-on")).thenReturn(Optional.of(camOn));
        when(sessionBucketStatsRepository.getTotalsBySessionId("sess-on")).thenReturn(totals);
        when(learningSessionRepository.save(any(LearningSession.class))).thenAnswer(inv -> inv.getArgument(0));

        LearningSession finished = learningSessionService.finish("sess-on", false, userId);

        assertNotNull(finished.getFocusScore());
        assertEquals(90.0f, finished.getFocusScore());
    }

    @Test
    void testIngestFrames_NonCameraSession_ThrowsIllegalState() {
        String userId = "u-1";
        User user = User.builder().id(userId).build();
        ContentItem lesson = ContentItem.builder().id("ci-1").title("Lesson 1").build();
        LearningSession camOff = LearningSession.builder()
                .id("sess-off").user(user).contentItem(lesson)
                .hasCameraPermission(false).cameraChoice("OFF")
                .status("LEARNING")
                .build();

        when(slidingWindowCache.getOrCreate("sess-off")).thenReturn(new SessionSlidingWindowCache.SessionMemoryState());
        when(learningSessionRepository.findById("sess-off")).thenReturn(Optional.of(camOff));

        EmotionBatchFramesRequest req = new EmotionBatchFramesRequest(List.of("data:image/jpeg;base64,abc"), 10.0f, 1.0, 60);
        assertThrows(IllegalStateException.class, () -> emotionIngestService.ingestFrames("sess-off", req, userId));
        verify(emotionRecognitionClient, never()).predictBatch(any(), any());
    }

    @Test
    void testGetLessonEmotionDetail_OnlyQueriesCameraSessions() {
        String userId = "u-1";
        User user = User.builder().id(userId).build();
        Course course = Course.builder().id("c-1").title("TOEIC").build();
        ContentItem lesson = ContentItem.builder().id("ci-1").title("Lesson 1").course(course).build();

        LearningSession camOff = LearningSession.builder()
                .id("s-off").user(user).contentItem(lesson).hasCameraPermission(false).status("FINISHED").build();

        when(contentItemRepository.findById("ci-1")).thenReturn(Optional.of(lesson));
        when(learningSessionRepository.findByUserIdAndContentItemIdOrderByStartTimeDesc(userId, "ci-1"))
                .thenReturn(List.of(camOff));

        StudentLessonEmotionDetailDto detail = studentReportService.getLessonEmotionDetail(userId, "ci-1");

        assertNull(detail.overallFocusScore());
        assertTrue(detail.timeline().isEmpty());
        verify(sessionBucketStatsRepository, never()).aggregateBySessionIdIn(any());
        verify(sessionBucketStatsRepository, never()).aggregateByUserIdAndContentItemId(any(), any());
    }
}
