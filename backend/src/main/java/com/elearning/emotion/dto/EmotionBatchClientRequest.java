package com.elearning.emotion.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.Map;

/**
 * Request khi frontend tự suy luận bằng MediaPipe WebAssembly trên trình duyệt
 * và gửi lô kết quả đã phân loại (tối đa 6 mẫu/lô theo BR-04) lên backend.
 */
public record EmotionBatchClientRequest(
        @NotEmpty @Size(max = 6, message = "Toi da 6 mau/lo theo BR-04")
        List<@Valid ClientPredictionItem> predictions,
        Float videoTimeSec,
        Double playbackRate,
        Integer videoDurationSec
) {
    public EmotionBatchClientRequest(List<ClientPredictionItem> predictions, Float videoTimeSec) {
        this(predictions, videoTimeSec, null, null);
    }

    public record ClientPredictionItem(
            @NotBlank String emotionLabel,
            String learningState,
            float confidenceScore,
            Map<String, Float> rawScores,
            String modelVersion,
            Float videoTimeSec,
            List<String> cues
    ) {}
}
