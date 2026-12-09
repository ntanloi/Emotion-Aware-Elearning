package com.elearning.emotion.service;

import com.elearning.emotion.config.RewardProperties;
import com.elearning.emotion.controller.EmotionController;
import com.elearning.emotion.dto.AdaptiveSuggestionDto;
import com.elearning.emotion.dto.EmotionBatchClientRequest;
import com.elearning.emotion.dto.EmotionBatchClientRequest.ClientPredictionItem;
import com.elearning.emotion.dto.EmotionBatchFramesResponseDto;
import com.elearning.emotion.entity.AiModel;
import com.elearning.emotion.entity.ContentItem;
import com.elearning.emotion.entity.Course;
import com.elearning.emotion.entity.LearningSession;
import com.elearning.emotion.entity.User;
import com.elearning.emotion.repository.AiModelRepository;
import com.elearning.emotion.repository.EmotionLogRepository;
import com.elearning.emotion.repository.LearningSessionRepository;
import com.elearning.emotion.service.VideoViewAttemptService.AttemptSnapshot;
import com.elearning.emotion.service.emotion.EmotionLogWriter;
import com.elearning.emotion.service.emotion.EmotionRecognitionClient;
import com.elearning.emotion.service.emotion.FaceLostTracker;
import com.elearning.emotion.service.emotion.SessionSlidingWindowCache;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class EmotionIngestServiceClientBatchTest {

    @Mock private EmotionRecognitionClient emotionRecognitionClient;
    @Mock private EmotionLogRepository emotionLogRepository;
    @Mock private LearningSessionRepository learningSessionRepository;
    @Mock private AiModelRepository aiModelRepository;
    @Mock private AdaptiveSuggestionService adaptiveSuggestionService;
    @Mock private SessionSlidingWindowCache slidingWindowCache;
    @Mock private EmotionLogWriter emotionLogWriter;
    @Mock private FaceLostTracker faceLostTracker;
    @Mock private RewardProperties rewardProps;
    @Mock private VideoViewAttemptService attemptService;
    @Mock private LearningSessionService learningSessionService;

    private EmotionIngestService ingestService;
    private EmotionController emotionController;

    @BeforeEach
    void setUp() {
        ingestService = new EmotionIngestService(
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
        emotionController = new EmotionController(ingestService);
    }

    private LearningSession buildActiveCamSession(String sessionId, String userId) {
        User student = User.builder().id(userId).build();
        User teacher = User.builder().id("teacher-1").build();
        Course course = Course.builder().id("course-1").teacher(teacher).build();
        ContentItem lesson = ContentItem.builder().id("lesson-1").course(course).build();
        return LearningSession.builder()
                .id(sessionId)
                .user(student)
                .contentItem(lesson)
                .hasCameraPermission(true)
                .cameraChoice("ON")
                .status("LEARNING")
                .build();
    }

    @Test
    void testIngestClientPredictions_RunsFullPipelineWithoutCallingAiServer() {
        String sessionId = "sess-client-1";
        String userId = "student-1";
        LearningSession session = buildActiveCamSession(sessionId, userId);
        SessionSlidingWindowCache.SessionMemoryState state = new SessionSlidingWindowCache.SessionMemoryState();

        when(slidingWindowCache.getOrCreate(sessionId)).thenReturn(state);
        when(learningSessionRepository.findById(sessionId)).thenReturn(Optional.of(session));
        when(aiModelRepository.findAll()).thenReturn(List.of());
        when(aiModelRepository.save(any(AiModel.class))).thenAnswer(inv -> {
            AiModel m = inv.getArgument(0);
            m.setId("model-wasm-id");
            return m;
        });

        AdaptiveSuggestionDto sug = new AdaptiveSuggestionDto(
                "sug-1", "CONFUSED_REPEAT", "Bạn có muốn xem lại đoạn này không?", 10, 20, "REWIND", LocalDateTime.now(), null
        );
        when(adaptiveSuggestionService.evaluateSuggestions(sessionId, "LEARNING", 42.5f)).thenReturn(sug);
        when(faceLostTracker.update(sessionId, true, false)).thenReturn(false);
        when(rewardProps.isTrackingEnabled()).thenReturn(true);
        when(learningSessionRepository.findAttemptId(sessionId)).thenReturn("attempt-1");
        AttemptSnapshot snap = new AttemptSnapshot("attempt-1", "IN_PROGRESS", 70.0, 5.0);
        when(attemptService.applyBatch(eq("attempt-1"), anyList(), eq(1.25), eq(120))).thenReturn(snap);

        ClientPredictionItem p1 = new ClientPredictionItem(
                "happy",
                "INTERESTED",
                0.91f,
                Map.of("neutral", 0.2f, "happy", 0.82f, "fearful", 0.0f, "sad", 0.0f),
                "mediapipe-rules-ml-v1.0-wasm",
                42.3f,
                List.of("smiling")
        );
        EmotionBatchClientRequest req = new EmotionBatchClientRequest(List.of(p1), 42.5f, 1.25, 120);

        EmotionBatchFramesResponseDto res = emotionController.ingestClientBatch(sessionId, req, userId);

        assertNotNull(res);
        assertEquals(1, res.logs().size());
        assertEquals("happy", res.logs().get(0).emotionLabel());
        assertEquals("INTERESTED", res.logs().get(0).learningState());
        assertEquals(42.5f, res.logs().get(0).videoTimeSec());
        assertEquals("LEARNING", res.sessionStatus());
        assertSame(sug, res.suggestion());
        assertSame(snap, res.attempt());

        assertNotNull(res.debug());
        assertEquals(0.82, ((Number) res.debug().get("interested")).doubleValue(), 1e-4);
        assertEquals("INTERESTED", res.debug().get("state"));
        assertEquals(List.of("smiling"), res.debug().get("cues"));

        ArgumentCaptor<AiModel> modelCaptor = ArgumentCaptor.forClass(AiModel.class);
        verify(aiModelRepository).save(modelCaptor.capture());
        assertEquals("mediapipe-wasm", modelCaptor.getValue().getFramework());

        verify(emotionLogWriter, times(1)).enqueue(any());
        verify(learningSessionRepository).touchSessionActivity(eq(sessionId), any());
        verify(emotionRecognitionClient, never()).predictBatch(any(), any());
    }

    @Test
    void testIngestClientPredictions_AllNoFaceTransitionsToFaceLostAndSuppressesSuggestion() {
        String sessionId = "sess-lost";
        String userId = "student-1";
        LearningSession session = buildActiveCamSession(sessionId, userId);
        SessionSlidingWindowCache.SessionMemoryState state = new SessionSlidingWindowCache.SessionMemoryState();

        when(slidingWindowCache.getOrCreate(sessionId)).thenReturn(state);
        when(learningSessionRepository.findById(sessionId)).thenReturn(Optional.of(session));
        when(aiModelRepository.findAll()).thenReturn(List.of(
                AiModel.builder().id("m-1").version("mediapipe-rules-ml-v1.0-wasm").framework("mediapipe-wasm").build()
        ));
        when(adaptiveSuggestionService.evaluateSuggestions(eq(sessionId), eq("LEARNING"), any()))
                .thenReturn(new AdaptiveSuggestionDto("s-1", "BORED", "msg", 0, 10, "PAUSE", LocalDateTime.now(), null));
        when(faceLostTracker.update(sessionId, false, true)).thenReturn(true);
        when(rewardProps.isTrackingEnabled()).thenReturn(false);

        ClientPredictionItem noFace = new ClientPredictionItem(
                "no_face",
                "NO_FACE",
                0.95f,
                Map.of("neutral", 0.0f, "happy", 0.0f, "fearful", 0.0f, "sad", 0.0f),
                "mediapipe-rules-ml-v1.0-wasm",
                12.0f,
                List.of("no face")
        );
        EmotionBatchFramesResponseDto res = ingestService.ingestClientPredictions(
                sessionId,
                new EmotionBatchClientRequest(List.of(noFace), 12.0f, 1.0, 60),
                userId
        );

        assertEquals("FACE_LOST", res.sessionStatus());
        assertNull(res.suggestion());
        verify(learningSessionService).markStatus(sessionId, "FACE_LOST");
    }

    @Test
    void testIngestClientPredictions_NormalizesInvalidFieldsAndRejectsNonCamera() {
        String sessionId = "sess-norm";
        String userId = "student-1";
        LearningSession session = buildActiveCamSession(sessionId, userId);
        SessionSlidingWindowCache.SessionMemoryState state = new SessionSlidingWindowCache.SessionMemoryState();

        when(slidingWindowCache.getOrCreate(sessionId)).thenReturn(state);
        when(learningSessionRepository.findById(sessionId)).thenReturn(Optional.of(session));
        when(aiModelRepository.findAll()).thenReturn(List.of(
                AiModel.builder().id("m-1").version("mediapipe-rules-ml-v1.0-wasm").framework("mediapipe-wasm").build()
        ));
        when(faceLostTracker.update(sessionId, true, false)).thenReturn(false);
        when(rewardProps.isTrackingEnabled()).thenReturn(false);

        ClientPredictionItem dirty = new ClientPredictionItem(
                "unknown_label",
                "INVALID_STATE",
                1.8f,
                Map.of("neutral", 1.5f, "bad_key", 0.9f),
                "   ",
                5.0f,
                List.of("  ", "smiling")
        );
        EmotionBatchFramesResponseDto res = ingestService.ingestClientPredictions(
                sessionId,
                new EmotionBatchClientRequest(List.of(dirty), 5.0f),
                userId
        );

        assertEquals("neutral", res.logs().get(0).emotionLabel());
        assertEquals("ENGAGED", res.logs().get(0).learningState());
        assertEquals(1.0f, res.logs().get(0).confidenceScore(), 1e-6);
        assertEquals("mediapipe-rules-ml-v1.0-wasm", res.logs().get(0).modelVersion());
        assertEquals(1.0, ((Number) res.debug().get("focused")).doubleValue(), 1e-6);

        LearningSession camOff = LearningSession.builder()
                .id("sess-off")
                .user(User.builder().id(userId).build())
                .hasCameraPermission(false)
                .cameraChoice("OFF")
                .status("LEARNING")
                .build();
        when(slidingWindowCache.getOrCreate("sess-off")).thenReturn(new SessionSlidingWindowCache.SessionMemoryState());
        when(learningSessionRepository.findById("sess-off")).thenReturn(Optional.of(camOff));
        assertThrows(IllegalStateException.class, () -> ingestService.ingestClientPredictions(
                "sess-off",
                new EmotionBatchClientRequest(List.of(dirty), 5.0f),
                userId
        ));
    }
}
