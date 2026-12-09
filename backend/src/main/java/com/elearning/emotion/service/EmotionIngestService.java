package com.elearning.emotion.service;

import com.elearning.emotion.dto.AdaptiveSuggestionDto;
import com.elearning.emotion.dto.EmotionBatchClientRequest;
import com.elearning.emotion.dto.EmotionBatchFramesRequest;
import com.elearning.emotion.dto.EmotionBatchFramesResponseDto;
import com.elearning.emotion.dto.EmotionBatchLabeledRequest;
import com.elearning.emotion.dto.EmotionLogDto;
import com.elearning.emotion.entity.AiModel;
import com.elearning.emotion.entity.EmotionLog;
import com.elearning.emotion.entity.LearningSession;
import com.elearning.emotion.repository.AiModelRepository;
import com.elearning.emotion.repository.EmotionLogRepository;
import com.elearning.emotion.repository.LearningSessionRepository;
import com.elearning.emotion.service.emotion.EmotionPrediction;
import com.elearning.emotion.service.emotion.EmotionRecognitionClient;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Noi ghi nhan Dong cam xuc (EMOTION_LOGS) - ho tro cac che do dau vao:
 *  1) ingestClientPredictions(): client tu suy luan bang MediaPipe WASM tren trinh duyet,
 *     chi gui ket qua va van chay day du Adaptive Suggestions, FACE_LOST va SSE giang vien.
 *  2) ingestFrames(): client gui anh tho, service nay goi EmotionRecognitionClient (interface)
 *     de suy luan qua AI Service va danh gia Adaptive Suggestions (Giai doan 8).
 *  3) ingestLabeled(): client da tu tinh nhan san (che do face-api.js/legacy).
 */
@Service
@RequiredArgsConstructor
@Transactional
@Slf4j
public class EmotionIngestService {

    private static final Set<String> ALLOWED_EMOTION_LABELS = Set.of(
            "neutral", "happy", "sad", "angry", "fearful", "disgusted", "surprised", "no_face"
    );
    private static final Set<String> ALLOWED_LEARNING_STATES = Set.of(
            "ENGAGED", "INTERESTED", "CONFUSED", "BORED", "NEUTRAL", "NO_FACE"
    );

    private final EmotionRecognitionClient emotionRecognitionClient;
    private final EmotionLogRepository emotionLogRepository;
    private final LearningSessionRepository sessionRepository;
    private final AiModelRepository aiModelRepository;
    private final AdaptiveSuggestionService adaptiveSuggestionService;
    private final com.elearning.emotion.service.emotion.SessionSlidingWindowCache slidingWindowCache;
    private final com.elearning.emotion.service.emotion.EmotionLogWriter emotionLogWriter;
    private final com.elearning.emotion.service.emotion.FaceLostTracker faceLostTracker;
    private final com.elearning.emotion.config.RewardProperties rewardProps;
    private final VideoViewAttemptService attemptService;
    private final LearningSessionService sessionService;

    private final java.util.Map<String, AiModel> modelCache = new java.util.concurrent.ConcurrentHashMap<>();

    public EmotionBatchFramesResponseDto ingestFrames(String sessionId, EmotionBatchFramesRequest req, String userId) {
        var state = ensureSessionState(sessionId, userId);
        List<EmotionPrediction> predictions = emotionRecognitionClient.predictBatch(sessionId, req.images());
        return processPredictions(state, sessionId, predictions, req.videoTimeSec(), req.playbackRate(), req.videoDurationSec());
    }

    /** Nhận lô dự đoán đã tính sẵn trên trình duyệt (MediaPipe WASM), dùng chung toàn bộ pipeline phía sau. */
    public EmotionBatchFramesResponseDto ingestClientPredictions(String sessionId, EmotionBatchClientRequest req, String userId) {
        var state = ensureSessionState(sessionId, userId);
        List<EmotionPrediction> predictions = req.predictions().stream()
                .map(EmotionIngestService::toValidatedPrediction)
                .toList();
        return processPredictions(state, sessionId, predictions, req.videoTimeSec(), req.playbackRate(), req.videoDurationSec());
    }

    private EmotionBatchFramesResponseDto processPredictions(
            com.elearning.emotion.service.emotion.SessionSlidingWindowCache.SessionMemoryState state,
            String sessionId,
            List<EmotionPrediction> predictions,
            Float videoTimeSec,
            Double playbackRate,
            Integer videoDurationSec) {
        String contentItemId = state.getContentItemId();
        String sessionUserId = state.getUserId();

        List<EmotionLogDto> logs = predictions.stream().map(p -> {
            AiModel model = resolveOrCreateModel(p.modelVersion());
            String lState = p.learningState() != null ? p.learningState() : EmotionPrediction.mapDefaultLearningState(p.emotionLabel());
            Float vTime = videoTimeSec != null ? videoTimeSec : p.videoTimeSec();
            String logId = java.util.UUID.randomUUID().toString();

            // 1. Cập nhật cửa sổ trượt trong RAM tức thì (<0.1ms)
            state.addFrame(lState, vTime);

            // 2. Đưa vào hàng đợi ghi bất đồng bộ (không chặn luồng HTTP của học viên)
            emotionLogWriter.enqueue(new com.elearning.emotion.service.emotion.EmotionLogWriter.EmotionLogRow(
                    logId,
                    sessionId,
                    contentItemId,
                    sessionUserId,
                    model != null ? model.getId() : null,
                    LocalDateTime.now(),
                    p.emotionLabel(),
                    lState,
                    p.confidenceScore(),
                    vTime
            ));

            return new EmotionLogDto(logId, p.emotionLabel(), lState, p.confidenceScore(), p.modelVersion(), vTime);
        }).toList();

        // 3. Đánh giá gợi ý thích ứng từ bộ nhớ RAM (độ trễ siêu thấp)
        AdaptiveSuggestionDto suggestion = adaptiveSuggestionService.evaluateSuggestions(sessionId, state.getStatus(), videoTimeSec);

        // 4. Cập nhật thời gian học thực tế active_seconds (giới hạn 10s/lần)
        LocalDateTime now = LocalDateTime.now();
        LocalDateTime lastTouch = state.getLastTouchAt();
        if (lastTouch == null || java.time.Duration.between(lastTouch, now).getSeconds() >= 10) {
            sessionRepository.touchSessionActivity(sessionId, now);
            state.setLastTouchAt(now);
        }

        // 5. Theo dõi có mặt camera (FACE_LOST) và lượt xem video hợp lệ (VideoViewAttempt)
        boolean anyFace = logs.stream().anyMatch(l -> !"NO_FACE".equalsIgnoreCase(l.learningState()));
        boolean allNoFace = !logs.isEmpty() && !anyFace;
        String sessionStatus = state.getStatus();
        VideoViewAttemptService.AttemptSnapshot attemptSnap = null;

        if ("LEARNING".equals(sessionStatus) || "FACE_LOST".equals(sessionStatus)) {
            String next = faceLostTracker.update(sessionId, anyFace, allNoFace) ? "FACE_LOST" : "LEARNING";
            if (!next.equals(sessionStatus)) {
                sessionService.markStatus(sessionId, next);
                sessionStatus = next;
            }
            if ("FACE_LOST".equals(sessionStatus)) {
                // Đã có cơ chế tự tạm dừng video, không sinh gợi ý cảnh báo rời cam
                suggestion = null;
            }
            if (rewardProps.isTrackingEnabled()) {
                try {
                    String attemptId = sessionRepository.findAttemptId(sessionId);
                    if (attemptId != null) {
                        var samples = logs.stream()
                                .map(l -> new VideoViewAttemptService.Sample(l.learningState(), l.videoTimeSec(), l.confidenceScore()))
                                .toList();
                        attemptSnap = attemptService.applyBatch(
                                attemptId,
                                samples,
                                playbackRate != null ? playbackRate : 1.0,
                                videoDurationSec
                        );
                    }
                } catch (Exception ex) {
                    // theo dõi lỗi không được làm hỏng luồng nhận diện
                    log.warn("Theo dõi lượt xem lỗi (session {}): {}", sessionId, ex.toString());
                }
            }
        }

        return new EmotionBatchFramesResponseDto(logs, suggestion, buildDebug(predictions), sessionStatus, attemptSnap);
    }

    private static EmotionPrediction toValidatedPrediction(EmotionBatchClientRequest.ClientPredictionItem item) {
        String rawLabel = item.emotionLabel() != null ? item.emotionLabel().trim().toLowerCase(Locale.ROOT) : "neutral";
        String emotionLabel = ALLOWED_EMOTION_LABELS.contains(rawLabel) ? rawLabel : "neutral";

        String rawState = item.learningState() != null ? item.learningState().trim().toUpperCase(Locale.ROOT) : "";
        String learningState = ALLOWED_LEARNING_STATES.contains(rawState)
                ? rawState
                : EmotionPrediction.mapDefaultLearningState(emotionLabel);

        float confidence = Float.isFinite(item.confidenceScore())
                ? Math.max(0.0f, Math.min(1.0f, item.confidenceScore()))
                : 0.0f;

        Map<String, Float> sanitizedRaw = new LinkedHashMap<>();
        if (item.rawScores() != null) {
            for (Map.Entry<String, Float> e : item.rawScores().entrySet()) {
                if (e.getKey() == null) continue;
                String key = e.getKey().trim().toLowerCase(Locale.ROOT);
                if (!ALLOWED_EMOTION_LABELS.contains(key)) continue;
                Float v = e.getValue();
                float val = (v != null && Float.isFinite(v)) ? Math.max(0.0f, Math.min(1.0f, v)) : 0.0f;
                sanitizedRaw.put(key, val);
            }
        }

        String rawVersion = item.modelVersion() != null ? item.modelVersion().trim() : "";
        String version = rawVersion.isEmpty()
                ? "mediapipe-rules-ml-v1.0-wasm"
                : rawVersion.substring(0, Math.min(rawVersion.length(), 100));

        List<String> cues = item.cues() == null
                ? List.of()
                : item.cues().stream()
                    .filter(c -> c != null && !c.isBlank())
                    .map(c -> {
                        String trimmed = c.trim();
                        return trimmed.length() > 64 ? trimmed.substring(0, 64) : trimmed;
                    })
                    .limit(10)
                    .toList();

        return new EmotionPrediction(emotionLabel, learningState, confidence, sanitizedRaw, version, item.videoTimeSec(), cues);
    }

    /**
     * Diem cac trang thai cua khung MOI NHAT de frontend ve thanh cam xuc khi test.
     * ai-service tra raw_emotion_scores: neutral=tap trung, happy=hung thu, fearful=boi roi, sad=chan.
     */
    private static java.util.Map<String, Object> buildDebug(List<EmotionPrediction> predictions) {
        if (predictions == null || predictions.isEmpty()) return null;
        EmotionPrediction last = predictions.get(predictions.size() - 1);
        java.util.Map<?, ?> rs = last.rawScores();
        if (rs == null || rs.isEmpty()) return null;
        java.util.Map<String, Object> dbg = new java.util.LinkedHashMap<>();
        dbg.put("focused", num(rs, "neutral"));
        dbg.put("interested", num(rs, "happy"));
        dbg.put("confused", num(rs, "fearful"));
        dbg.put("bored", num(rs, "sad"));
        dbg.put("state", last.learningState());
        dbg.put("confidence", last.confidenceScore());
        dbg.put("cues", last.cues() != null ? last.cues() : List.of());
        dbg.put("modelVersion", last.modelVersion());
        return dbg;
    }

    private static double num(java.util.Map<?, ?> m, String key) {
        Object v = m.get(key);
        return v instanceof Number n ? n.doubleValue() : 0.0;
    }

    /** Che do legacy: client (vd face-api.js) da tinh san nhan, chi luu lai. */
    public List<EmotionLogDto> ingestLabeled(String sessionId, EmotionBatchLabeledRequest req, String userId) {
        var state = ensureSessionState(sessionId, userId);
        AiModel legacyModel = resolveOrCreateModel("face-api.js");
        String contentItemId = state.getContentItemId();
        String sessionUserId = state.getUserId();

        List<EmotionLogDto> result = req.entries().stream().map(entry -> {
            String lState = EmotionPrediction.mapDefaultLearningState(entry.emotionLabel());
            String logId = java.util.UUID.randomUUID().toString();

            state.addFrame(lState, null);

            emotionLogWriter.enqueue(new com.elearning.emotion.service.emotion.EmotionLogWriter.EmotionLogRow(
                    logId,
                    sessionId,
                    contentItemId,
                    sessionUserId,
                    legacyModel != null ? legacyModel.getId() : null,
                    LocalDateTime.now(),
                    entry.emotionLabel(),
                    lState,
                    entry.confidenceScore(),
                    null
            ));

            return new EmotionLogDto(logId, entry.emotionLabel(), lState, entry.confidenceScore(),
                    legacyModel != null ? legacyModel.getVersion() : "unknown", null);
        }).toList();

        LocalDateTime now = LocalDateTime.now();
        LocalDateTime lastTouch = state.getLastTouchAt();
        if (lastTouch == null || java.time.Duration.between(lastTouch, now).getSeconds() >= 10) {
            sessionRepository.touchSessionActivity(sessionId, now);
            state.setLastTouchAt(now);
        }
        return result;
    }

    private com.elearning.emotion.service.emotion.SessionSlidingWindowCache.SessionMemoryState ensureSessionState(String sessionId, String userId) {
        var state = slidingWindowCache.getOrCreate(sessionId);
        if (!state.isMetadataLoaded()) {
            LearningSession session = getSessionOrThrow(sessionId, userId);
            String contentItemId = session.getContentItem() != null ? session.getContentItem().getId() : null;
            String courseId = (session.getContentItem() != null && session.getContentItem().getCourse() != null)
                    ? session.getContentItem().getCourse().getId() : null;
            String teacherId = (session.getContentItem() != null && session.getContentItem().getCourse() != null
                    && session.getContentItem().getCourse().getTeacher() != null)
                    ? session.getContentItem().getCourse().getTeacher().getId() : null;
            String sessionUserId = session.getUser() != null ? session.getUser().getId() : userId;
            if (teacherId != null && teacherId.equals(sessionUserId)) {
                throw new SecurityException("Khong ghi nhan du lieu cam xuc cho giang vien trong khoa hoc cua chinh minh");
            }

            state.initMetadata(sessionId, sessionUserId, contentItemId, courseId, teacherId, session.getStatus());
            if (teacherId != null) {
                slidingWindowCache.registerTeacherSession(teacherId, sessionId);
            }
        } else {
            if (userId == null || !userId.equals(state.getUserId())) {
                throw new SecurityException("Ban khong co quyen gui du lieu cam xuc cho phien hoc nay");
            }
            if (state.getTeacherId() != null && state.getTeacherId().equals(userId)) {
                throw new SecurityException("Khong ghi nhan du lieu cam xuc cho giang vien trong khoa hoc cua chinh minh");
            }
            if ("FINISHED".equals(state.getStatus()) || "ABANDONED".equals(state.getStatus())) {
                throw new IllegalStateException("Phiên học đã kết thúc, không thể gửi thêm dữ liệu cảm xúc");
            }
        }
        return state;
    }

    private AiModel resolveOrCreateModel(String version) {
        if (version == null) version = "default";
        String framework = version.contains("wasm") ? "mediapipe-wasm" : "pytorch";
        return modelCache.computeIfAbsent(version, v ->
                aiModelRepository.findAll().stream()
                        .filter(m -> v.equals(m.getVersion()))
                        .findFirst()
                        .orElseGet(() -> aiModelRepository.save(
                                AiModel.builder().version(v).framework(framework).isActive(true).build()))
        );
    }

    private LearningSession getSessionOrThrow(String sessionId, String userId) {
        LearningSession session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new IllegalArgumentException("Khong tim thay phien hoc"));
        if (userId == null || !session.getUser().getId().equals(userId)) {
            throw new SecurityException("Ban khong co quyen gui du lieu cam xuc cho phien hoc nay");
        }
        if (session.getEndTime() != null || "FINISHED".equals(session.getStatus()) || "ABANDONED".equals(session.getStatus())) {
            throw new IllegalStateException("Phiên học đã kết thúc, không thể gửi thêm dữ liệu cảm xúc");
        }
        if (!Boolean.TRUE.equals(session.getHasCameraPermission()) || "OFF".equalsIgnoreCase(session.getCameraChoice())) {
            throw new IllegalStateException("Phiên học này không bật camera nên không ghi nhận dữ liệu cảm xúc");
        }
        return session;
    }
}
