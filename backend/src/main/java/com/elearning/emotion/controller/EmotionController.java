package com.elearning.emotion.controller;

import com.elearning.emotion.dto.EmotionBatchClientRequest;
import com.elearning.emotion.dto.EmotionBatchFramesRequest;
import com.elearning.emotion.dto.EmotionBatchFramesResponseDto;
import com.elearning.emotion.dto.EmotionBatchLabeledRequest;
import com.elearning.emotion.dto.EmotionLogDto;
import com.elearning.emotion.service.EmotionIngestService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 3 endpoint ghi nhan Dong cam xuc vao EMOTION_LOGS:
 *  - /emotions/client-batch : frontend tu suy luan MediaPipe WASM tren trinh duyet, chi gui ket qua va van chay day du Adaptive Suggestion + SSE
 *  - /frames/batch          : frontend gui anh tho -> backend goi AI (mock hoac ai-service) va tra ve Adaptive Suggestion
 *  - /emotions/batch        : frontend da tu tinh nhan san (che do face-api.js/legacy hoac test nhanh)
 * Xem docs/erd.md va docs/ai-service-contract.md de biet ly do thiet ke.
 */
@RestController
@RequestMapping("/api/sessions/{sessionId}")
@RequiredArgsConstructor
public class EmotionController {

    private final EmotionIngestService ingestService;

    @PostMapping("/frames/batch")
    public EmotionBatchFramesResponseDto ingestFrames(@PathVariable String sessionId,
                                                      @Valid @RequestBody EmotionBatchFramesRequest req,
                                                      @AuthenticationPrincipal String userId) {
        return ingestService.ingestFrames(sessionId, req, userId);
    }

    @PostMapping("/emotions/client-batch")
    public EmotionBatchFramesResponseDto ingestClientBatch(@PathVariable String sessionId,
                                                           @Valid @RequestBody EmotionBatchClientRequest req,
                                                           @AuthenticationPrincipal String userId) {
        return ingestService.ingestClientPredictions(sessionId, req, userId);
    }

    @PostMapping("/emotions/batch")
    public List<EmotionLogDto> ingestLabeled(@PathVariable String sessionId,
                                             @Valid @RequestBody EmotionBatchLabeledRequest req,
                                             @AuthenticationPrincipal String userId) {
        return ingestService.ingestLabeled(sessionId, req, userId);
    }
}
