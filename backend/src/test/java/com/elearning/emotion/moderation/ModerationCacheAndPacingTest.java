package com.elearning.emotion.moderation;

import com.elearning.emotion.entity.ContentAnalysisCache;
import com.elearning.emotion.moderation.client.HttpAiServiceVocabClient;
import com.elearning.emotion.moderation.client.HttpModerationLlmClient;
import com.elearning.emotion.moderation.client.LlmCacheService;
import com.elearning.emotion.moderation.client.VocabCheckItemDto;
import com.elearning.emotion.moderation.client.VocabCheckResultDto;
import com.elearning.emotion.repository.ContentAnalysisCacheRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpEntity;
import org.springframework.http.ResponseEntity;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.client.RestTemplate;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class ModerationCacheAndPacingTest {

    @Test
    @DisplayName("LlmCacheService & HttpModerationLlmClient: hash SHA-256 đúng 64 ký tự và đổi khi nội dung sửa")
    void testSha256HashFitsChar64AndInvalidatesOnEdit() {
        ContentAnalysisCacheRepository repo = mock(ContentAnalysisCacheRepository.class);
        when(repo.findById(any())).thenReturn(Optional.empty());
        LlmCacheService cacheService = new LlmCacheService(repo);

        // Giả lập key dài 85 ký tự như courseId:vocab:vocabId
        String longKey = "11111111-2222-3333-4444-555555555555:vocab:aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
        assertTrue(longKey.length() > 64);

        cacheService.saveCache(longKey, "AI-05", "v1.0", "gemini-3.5-flash-lite", "{\"meaning_ok\":false}");

        ArgumentCaptor<ContentAnalysisCache> captor = ArgumentCaptor.forClass(ContentAnalysisCache.class);
        verify(repo).save(captor.capture());
        assertEquals(64, captor.getValue().getId().getContentHash().length());

        HttpModerationLlmClient client = new HttpModerationLlmClient(
                cacheService,
                new ObjectMapper(),
                true,
                "gemini",
                "gemini-3.5-flash-lite",
                "test-key",
                "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
                5000,
                20,
                100,
                -1
        );

        RestTemplate mockRest = mock(RestTemplate.class);
        when(mockRest.postForEntity(anyString(), any(HttpEntity.class), eq(String.class)))
                .thenReturn(ResponseEntity.ok("{\"choices\":[{\"message\":{\"content\":\"{\\\"meaning_ok\\\":false}\"}}]}"));
        ReflectionTestUtils.setField(client, "restTemplate", mockRest);
        ReflectionTestUtils.setField(client, "minIntervalMs", 0L);

        var r1 = client.callLlm("AI-05", "v1.0", "Prompt {data}", "{\"word\":\"airport\",\"meaning\":\"Sân bay\"}", longKey);
        var r2 = client.callLlm("AI-05", "v1.0", "Prompt {data}", "{\"word\":\"airport\",\"meaning\":\"Tủ lạnh\"}", longKey);

        assertTrue(r1.isSuccess());
        assertTrue(r2.isSuccess());
        // Vì dataJson khác nhau nên hash khác nhau -> phải gọi LLM lại thay vì trả cache cũ
        verify(mockRest, times(2)).postForEntity(anyString(), any(HttpEntity.class), eq(String.class));

        ArgumentCaptor<ContentAnalysisCache> saved = ArgumentCaptor.forClass(ContentAnalysisCache.class);
        verify(repo, times(3)).save(saved.capture());
        for (ContentAnalysisCache item : saved.getAllValues()) {
            assertEquals(64, item.getId().getContentHash().length());
        }
    }

    @Test
    @DisplayName("HttpAiServiceVocabClient: sửa phiên âm IPA làm mới cache thay vì trả kết quả cũ")
    void testVocabCacheInvalidatesWhenIpaChanges() {
        HttpAiServiceVocabClient client = new HttpAiServiceVocabClient(
                "http://nlp.example",
                true,
                "secret",
                45000,
                new ObjectMapper()
        );

        AtomicInteger calls = new AtomicInteger(0);
        RestTemplate mockRest = mock(RestTemplate.class);
        when(mockRest.postForEntity(eq("http://nlp.example/v1/vocab/check"), any(), eq(String.class)))
                .thenAnswer(inv -> {
                    int n = calls.incrementAndGet();
                    boolean ipaOk = (n == 1);
                    String json = String.format(
                            "{\"results\":[{\"word\":\"airport\",\"in_dictionary\":true,\"valid_pos\":[\"noun\"],\"pos_match\":true,\"ipa_match\":%s,\"frequency_zipf\":5.1,\"is_rare\":false,\"suggestions\":[]}]}",
                            ipaOk
                    );
                    return ResponseEntity.ok(json);
                });
        ReflectionTestUtils.setField(client, "restTemplate", mockRest);

        try {
            VocabCheckItemDto valid = VocabCheckItemDto.builder().word("airport").partOfSpeech("noun").ipa("/ˈeəpɔːt/").build();
            VocabCheckItemDto badIpa = VocabCheckItemDto.builder().word("airport").partOfSpeech("noun").ipa("a").build();

            Map<String, VocabCheckResultDto> res1 = client.checkVocabBatch(List.of(valid));
            Map<String, VocabCheckResultDto> res1Again = client.checkVocabBatch(List.of(valid));
            Map<String, VocabCheckResultDto> res2 = client.checkVocabBatch(List.of(badIpa));

            assertTrue(res1.get("airport").isIpaMatch());
            assertTrue(res1Again.get("airport").isIpaMatch());
            assertFalse(res2.get("airport").isIpaMatch());
            assertEquals(2, calls.get());
        } finally {
            client.shutdown();
        }
    }
}
