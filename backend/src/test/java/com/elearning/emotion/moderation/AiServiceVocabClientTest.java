package com.elearning.emotion.moderation;

import com.elearning.emotion.controller.AuthController;
import com.elearning.emotion.controller.SystemWakeupController;
import com.elearning.emotion.dto.LoginRequest;
import com.elearning.emotion.moderation.client.AiServiceVocabClient;
import com.elearning.emotion.moderation.client.HttpAiServiceVocabClient;
import com.elearning.emotion.moderation.client.VocabCheckItemDto;
import com.elearning.emotion.moderation.client.VocabCheckResultDto;
import com.elearning.emotion.security.RateLimiterService;
import com.elearning.emotion.service.AuthService;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.ResponseEntity;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.client.RestTemplate;

import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

class AiServiceVocabClientTest {

    @Test
    @DisplayName("AiServiceVocabClient: Chế độ chịu lỗi khi ai-service chưa khởi động")
    void testGracefulDegradationWhenAiServiceDown() {
        HttpAiServiceVocabClient client = new HttpAiServiceVocabClient(
                "http://localhost:59998",
                true,
                "test-secret",
                500,
                new ObjectMapper()
        );

        VocabCheckItemDto item = VocabCheckItemDto.builder()
                .word("abandon")
                .partOfSpeech("verb")
                .build();

        Map<String, VocabCheckResultDto> res = client.checkVocabBatch(Collections.singletonList(item));
        assertNotNull(res);
        assertTrue(res.isEmpty());
        assertFalse(client.isAvailable());

        List<String> lemmas = client.getLemmas("The dog was running");
        assertNotNull(lemmas);
        assertTrue(lemmas.isEmpty());
    }

    @Test
    @DisplayName("SystemWakeupController + warmupAsync: Gọi /health bất đồng bộ và throttle chống spam")
    void testWarmupAsyncSendsHealthAndThrottles() throws Exception {
        HttpAiServiceVocabClient client = new HttpAiServiceVocabClient(
                "https://toeic-nlp.example.com/",
                true,
                "test-secret",
                45000,
                new ObjectMapper()
        );

        AtomicInteger hits = new AtomicInteger(0);
        RestTemplate mockRest = mock(RestTemplate.class);
        when(mockRest.getForEntity(eq("https://toeic-nlp.example.com/health"), eq(String.class)))
                .thenAnswer(inv -> {
                    hits.incrementAndGet();
                    return ResponseEntity.ok("{\"status\":\"ok\"}");
                });
        ReflectionTestUtils.setField(client, "restTemplate", mockRest);

        try {
            SystemWakeupController controller = new SystemWakeupController(client);
            var response = controller.wakeup();
            assertEquals(200, response.getStatusCode().value());
            assertEquals(Boolean.TRUE, response.getBody().get("ok"));

            long deadline = System.currentTimeMillis() + 2000;
            while (hits.get() == 0 && System.currentTimeMillis() < deadline) {
                Thread.sleep(20);
            }
            assertEquals(1, hits.get());
            assertTrue(client.isAvailable());

            // Gọi lại liên tiếp trong thời gian cooldown -> chỉ 1 request tới /health
            controller.wakeup();
            controller.wakeup();
            Thread.sleep(150);
            assertEquals(1, hits.get());
        } finally {
            client.shutdown();
        }
    }

    @Test
    @DisplayName("AuthController: Kích hoạt đánh thức service NLP ngầm khi đăng nhập")
    void testAuthLoginTriggersWarmup() {
        AuthService authService = mock(AuthService.class);
        RateLimiterService rateLimiter = mock(RateLimiterService.class);
        AiServiceVocabClient vocabClient = mock(AiServiceVocabClient.class);
        HttpServletRequest req = mock(HttpServletRequest.class);
        when(req.getRemoteAddr()).thenReturn("127.0.0.1");

        AuthController authController = new AuthController(authService, rateLimiter, vocabClient);
        authController.login(new LoginRequest("user@example.com", "secret123"), req);

        verify(vocabClient, times(1)).warmupAsync();
        verify(authService, times(1)).login(any(LoginRequest.class));
    }
}
