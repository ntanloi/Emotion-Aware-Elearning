package com.elearning.emotion.moderation.rule.voc;

import com.elearning.emotion.entity.*;
import com.elearning.emotion.enums.ToeicPart;
import com.elearning.emotion.moderation.model.ModerationContext;
import com.elearning.emotion.moderation.model.RuleIssue;
import com.elearning.emotion.moderation.model.Severity;
import com.elearning.emotion.moderation.rule.med.Med01_AudioQualityRule;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class Voc12AndMed01AudioRuleTest {

    private final Med01_AudioQualityRule med01 = new Med01_AudioQualityRule();
    private final Voc12_WordAudioRequiredRule voc12 = new Voc12_WordAudioRequiredRule();
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    @DisplayName("MED-01: Bỏ qua giới hạn minSec cho audio phát âm từ vựng (0s–1s), vẫn bắt câu Listening < 2s và URL rỗng")
    void testMed01_SkipsDurationCheckForVocabPronunciationAudioOnly() throws Exception {
        Course course = Course.builder().id("c-1").build();
        JsonNode policy = objectMapper.readTree("{\"audio\":{\"minSec\":2,\"maxSec\":600}}");

        MediaAsset vocabUk0s = MediaAsset.builder()
                .id("aud-soup-uk")
                .type("AUDIO")
                .url("https://cdn.example.com/soup-uk.mp3")
                .durationSec(0)
                .build();
        MediaAsset vocabUs1s = MediaAsset.builder()
                .id("aud-soup-us")
                .type("AUDIO")
                .url("https://cdn.example.com/soup-us.mp3")
                .durationSec(1)
                .build();
        MediaAsset blankVocabAudio = MediaAsset.builder()
                .id("aud-blank-uk")
                .type("AUDIO")
                .url("   ")
                .durationSec(1)
                .build();
        MediaAsset shortQuestionAudio = MediaAsset.builder()
                .id("aud-q-p1")
                .type("AUDIO")
                .url("https://cdn.example.com/part1-q1.mp3")
                .durationSec(1)
                .build();
        MediaAsset shortExampleAudio = MediaAsset.builder()
                .id("aud-ex-1")
                .type("AUDIO")
                .url("https://cdn.example.com/example-1.mp3")
                .durationSec(1)
                .build();

        VocabWord w1 = VocabWord.builder()
                .id("vw-soup")
                .word("soup")
                .meaningVi("súp")
                .audioUk(vocabUk0s)
                .audioUs(vocabUs1s)
                .build();
        VocabWord w2 = VocabWord.builder()
                .id("vw-broken")
                .word("airport")
                .meaningVi("sân bay")
                .audioUk(blankVocabAudio)
                .build();
        VocabExample ex1 = VocabExample.builder()
                .id("ex-1")
                .word(w1)
                .sentenceEn("The restaurant serves hot soup daily.")
                .sentenceVi("Nhà hàng phục vụ súp nóng mỗi ngày.")
                .audio(shortExampleAudio)
                .build();
        Question qP1 = Question.builder()
                .id("q-p1")
                .toeicPart(ToeicPart.PART_1)
                .audio(shortQuestionAudio)
                .build();

        Map<String, MediaAsset> mediaMap = new LinkedHashMap<>();
        mediaMap.put(vocabUk0s.getId(), vocabUk0s);
        mediaMap.put(vocabUs1s.getId(), vocabUs1s);
        mediaMap.put(blankVocabAudio.getId(), blankVocabAudio);
        mediaMap.put(shortQuestionAudio.getId(), shortQuestionAudio);
        mediaMap.put(shortExampleAudio.getId(), shortExampleAudio);

        ModerationContext ctx = ModerationContext.builder()
                .course(course)
                .policy(policy)
                .vocabWords(List.of(w1, w2))
                .vocabExamples(List.of(ex1))
                .examplesByWord(Map.of(w1.getId(), List.of(ex1)))
                .questions(List.of(qP1))
                .mediaMap(mediaMap)
                .build();

        List<RuleIssue> issues = med01.evaluate(ctx);
        List<String> flaggedTargetIds = issues.stream().map(RuleIssue::getTargetId).toList();

        assertFalse(flaggedTargetIds.contains("aud-soup-uk"), "Audio phát âm UK 0s không được báo lỗi thời lượng");
        assertFalse(flaggedTargetIds.contains("aud-soup-us"), "Audio phát âm US 1s không được báo lỗi thời lượng");
        assertTrue(flaggedTargetIds.contains("aud-blank-uk"), "Audio phát âm rỗng URL vẫn phải báo lỗi");
        assertTrue(flaggedTargetIds.contains("aud-q-p1"), "Audio câu hỏi Listening < 2s vẫn phải báo lỗi");
        assertTrue(flaggedTargetIds.contains("aud-ex-1"), "Audio câu ví dụ < 2s vẫn phải báo lỗi");
        assertEquals(3, issues.size());
    }

    @Test
    @DisplayName("VOC-12: Chỉ bắt lỗi từ vựng khi thiếu hoàn toàn audio phát âm UK/US hợp lệ")
    void testVoc12_RequiresAtLeastOneValidPronunciationAudio() throws Exception {
        Course course = Course.builder().id("c-1").build();

        MediaAsset audio1s = MediaAsset.builder()
                .id("aud-1s")
                .type("AUDIO")
                .url("https://cdn.example.com/airport-us.mp3")
                .durationSec(1)
                .build();
        MediaAsset blankAudio = MediaAsset.builder()
                .id("aud-blank")
                .type("AUDIO")
                .url("")
                .durationSec(1)
                .build();

        VocabWord hasUsOnly = VocabWord.builder()
                .id("vw-has-us")
                .word("airport")
                .meaningVi("sân bay")
                .audioUs(audio1s)
                .build();
        VocabWord missingBoth = VocabWord.builder()
                .id("vw-no-audio")
                .word("ticket")
                .meaningVi("vé")
                .build();
        VocabWord blankOnly = VocabWord.builder()
                .id("vw-blank-audio")
                .word("baggage")
                .meaningVi("hành lý")
                .audioUk(blankAudio)
                .build();

        ModerationContext ctx = ModerationContext.builder()
                .course(course)
                .vocabWords(List.of(hasUsOnly, missingBoth, blankOnly))
                .build();

        List<RuleIssue> issues = voc12.evaluate(ctx);
        assertEquals(2, issues.size());
        assertTrue(issues.stream().allMatch(i -> "VOC-12".equals(i.getRuleId())
                && i.getSeverity() == Severity.ERROR
                && "VOCAB_WORD".equals(i.getTargetType())));
        assertEquals(List.of("vw-no-audio", "vw-blank-audio"),
                issues.stream().map(RuleIssue::getTargetId).toList());

        // Khi policy tắt requireAudio -> không bắt lỗi VOC-12
        JsonNode disabledPolicy = objectMapper.readTree("{\"sections\":{\"VOCAB\":{\"requireAudio\":false}}}");
        ModerationContext disabledCtx = ModerationContext.builder()
                .course(course)
                .policy(disabledPolicy)
                .vocabWords(List.of(missingBoth))
                .build();
        assertTrue(voc12.evaluate(disabledCtx).isEmpty());
    }
}
