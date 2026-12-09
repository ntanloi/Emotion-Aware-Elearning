package com.elearning.emotion.moderation;

import com.elearning.emotion.entity.AnswerOption;
import com.elearning.emotion.entity.ContentAnalysisCache;
import com.elearning.emotion.entity.Course;
import com.elearning.emotion.entity.Question;
import com.elearning.emotion.entity.VocabWord;
import com.elearning.emotion.moderation.client.FakeLlmClient;
import com.elearning.emotion.moderation.client.HttpAiServiceVocabClient;
import com.elearning.emotion.moderation.client.HttpModerationLlmClient;
import com.elearning.emotion.moderation.client.LlmAnalysisResponse;
import com.elearning.emotion.moderation.client.LlmCacheService;
import com.elearning.emotion.moderation.client.ModerationLlmClient;
import com.elearning.emotion.moderation.client.VocabCheckItemDto;
import com.elearning.emotion.moderation.client.VocabCheckResultDto;
import com.elearning.emotion.moderation.engine.RuleRegistry;
import com.elearning.emotion.moderation.model.ModerationContext;
import com.elearning.emotion.moderation.rule.ai.Ai01_KeyPlausibilityRule;
import com.elearning.emotion.moderation.rule.ai.Ai02_AmbiguityRule;
import com.elearning.emotion.moderation.rule.ai.Ai03_ExplanationQualityRule;
import com.elearning.emotion.moderation.rule.ai.Ai04_GrammarTopicMatchRule;
import com.elearning.emotion.moderation.rule.ai.Ai05_VocabMeaningAccuracyRule;
import com.elearning.emotion.moderation.rule.ai.Ai06_ContextSafetyRule;
import com.elearning.emotion.moderation.rule.ai.Ai07_ToeicStyleFitRule;
import com.elearning.emotion.moderation.rule.ai.Ai08_ClaimsAccuracyRule;
import com.elearning.emotion.repository.ContentAnalysisCacheRepository;
import com.elearning.emotion.service.LexiconService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.http.HttpEntity;
import org.springframework.http.ResponseEntity;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.client.RestTemplate;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.stream.Collectors;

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

    @Test
    @DisplayName("RuleRegistry: Mặc định chỉ kích hoạt 3 luật AI (AI-03, AI-05, AI-06), tắt AI-01/02/04/07/08")
    void testOnlySelectedAiRulesEnabledByDefault() {
        new ApplicationContextRunner()
                .withBean(ModerationLlmClient.class, FakeLlmClient::new)
                .withBean(ObjectMapper.class, ObjectMapper::new)
                .withBean(LexiconService.class, () -> mock(LexiconService.class))
                .withUserConfiguration(
                        RuleRegistry.class,
                        Ai01_KeyPlausibilityRule.class,
                        Ai02_AmbiguityRule.class,
                        Ai03_ExplanationQualityRule.class,
                        Ai04_GrammarTopicMatchRule.class,
                        Ai05_VocabMeaningAccuracyRule.class,
                        Ai06_ContextSafetyRule.class,
                        Ai07_ToeicStyleFitRule.class,
                        Ai08_ClaimsAccuracyRule.class
                )
                .run(context -> {
                    RuleRegistry registry = context.getBean(RuleRegistry.class);
                    Set<String> activeIds = registry.getAllRules().stream()
                            .map(r -> r.id())
                            .collect(Collectors.toSet());
                    assertEquals(Set.of("AI-03", "AI-05", "AI-06"), activeIds);
                });
    }

    @Test
    @DisplayName("AI-05: Tách phần nghĩa tiếng Việt trước dấu '=' và bỏ qua ví dụ")
    void testAi05ExtractsVietnameseBeforeEqualsAndAcceptsBilingualGloss() {
        ModerationLlmClient llmClient = mock(ModerationLlmClient.class);
        when(llmClient.isEnabled()).thenReturn(true);
        ArgumentCaptor<String> dataCaptor = ArgumentCaptor.forClass(String.class);
        when(llmClient.callLlm(eq("AI-05"), anyString(), anyString(), dataCaptor.capture(), anyString()))
                .thenReturn(LlmAnalysisResponse.builder()
                        .success(true)
                        .rawJson("{\"meaning_ok\":true,\"confidence\":0.96,\"better\":\"\"}")
                        .model("gemini-3.5-flash-lite")
                        .promptVersion("v1.1")
                        .build());

        VocabWord vw = VocabWord.builder()
                .id("vw-spray")
                .word("spray")
                .partOfSpeech("v")
                .meaningVi("xịt, phun =to send tiny drops of liquid into the air")
                .build();

        ModerationContext ctx = ModerationContext.builder()
                .course(Course.builder().id("c-spray").title("Test").build())
                .vocabWords(List.of(vw))
                .build();

        Ai05_VocabMeaningAccuracyRule rule = new Ai05_VocabMeaningAccuracyRule(llmClient, new ObjectMapper());
        var issues = rule.evaluate(ctx);

        assertTrue(issues.isEmpty());
        String sentJson = dataCaptor.getValue();
        assertTrue(sentJson.contains("\"meaning_vi\":\"xịt, phun\""), sentJson);
        assertFalse(sentJson.contains("to send tiny drops"), sentJson);
    }

    @Test
    @DisplayName("AI-03: Bắt lỗi giải thích mâu thuẫn với đáp án đã chọn")
    void testAi03ExplanationContradictionWorksCleanly() {
        ModerationLlmClient llmClient = mock(ModerationLlmClient.class);
        when(llmClient.isEnabled()).thenReturn(true);
        when(llmClient.callLlm(eq("AI-03"), anyString(), anyString(), anyString(), anyString()))
                .thenReturn(LlmAnalysisResponse.builder()
                        .success(true)
                        .rawJson("{\"explanation_ok\":false,\"issue\":\"Giải thích chọn B nhưng đáp án đúng lại đặt là D.\"}")
                        .model("gemini-3.5-flash-lite")
                        .promptVersion("v1.0")
                        .build());

        Question q = Question.builder()
                .id("q-ai03")
                .content("She ___ to work.")
                .explanation("Nhìn vào câu này nên chọn đáp án B vì chủ ngữ là ngôi 3.")
                .build();
        AnswerOption optD = AnswerOption.builder().id("o-d").question(q).label("D").content("D").correct(true).build();

        ModerationContext ctx = ModerationContext.builder()
                .course(Course.builder().id("c-ai03").title("Test").build())
                .questions(List.of(q))
                .optionsByQuestion(Map.of("q-ai03", List.of(optD)))
                .build();

        Ai03_ExplanationQualityRule rule = new Ai03_ExplanationQualityRule(llmClient, new ObjectMapper());
        var issues = rule.evaluate(ctx);
        assertEquals(1, issues.size());
        assertEquals("AI-03", issues.get(0).getRuleId());
        assertTrue(issues.get(0).getMessage().contains("mâu thuẫn"));
    }
}
