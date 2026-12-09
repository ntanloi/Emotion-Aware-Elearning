package com.elearning.emotion.controller;

import com.elearning.emotion.moderation.client.AiServiceVocabClient;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/**
 * Endpoint nhe (khong truy van DB) de frontend bao hieu phien hoat dong
 * va kich hoat danh thuc ngam service NLP (toeic-nlp) tren luong nen.
 */
@RestController
@RequestMapping("/api/system")
@RequiredArgsConstructor
public class SystemWakeupController {

    private final AiServiceVocabClient aiServiceVocabClient;

    @GetMapping("/wakeup")
    public ResponseEntity<Map<String, Object>> wakeup() {
        aiServiceVocabClient.warmupAsync();
        return ResponseEntity.ok(Map.of("ok", true));
    }

    @EventListener(ApplicationReadyEvent.class)
    public void onApplicationReady() {
        aiServiceVocabClient.warmupAsync();
    }
}
