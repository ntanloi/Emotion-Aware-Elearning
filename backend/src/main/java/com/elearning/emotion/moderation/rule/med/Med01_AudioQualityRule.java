package com.elearning.emotion.moderation.rule.med;

import com.elearning.emotion.entity.MediaAsset;
import com.elearning.emotion.entity.Passage;
import com.elearning.emotion.entity.Question;
import com.elearning.emotion.entity.VocabExample;
import com.elearning.emotion.entity.VocabWord;
import com.elearning.emotion.moderation.model.ModerationContext;
import com.elearning.emotion.moderation.model.RuleIssue;
import com.elearning.emotion.moderation.model.Severity;
import com.elearning.emotion.moderation.rule.ModerationRule;
import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Component
public class Med01_AudioQualityRule implements ModerationRule {

    @Override
    public String id() { return "MED-01"; }

    @Override
    public String category() { return "CONTENT"; }

    @Override
    public Severity defaultSeverity() { return Severity.ERROR; }

    @Override
    public List<RuleIssue> evaluate(ModerationContext ctx) {
        List<RuleIssue> issues = new ArrayList<>();
        if (ctx.getMediaMap() == null) return issues;

        JsonNode policy = ctx.getPolicy();
        int minSec = policy != null && policy.has("audio") ? policy.path("audio").path("minSec").asInt(2) : 2;
        int maxSec = policy != null && policy.has("audio") ? policy.path("audio").path("maxSec").asInt(600) : 600;
        String courseId = ctx.getCourse() != null ? ctx.getCourse().getId() : "";
        Set<String> vocabPronunciationOnlyAudioIds = resolveVocabPronunciationOnlyAudioIds(ctx);

        for (MediaAsset m : ctx.getMediaMap().values()) {
            if ("AUDIO".equalsIgnoreCase(m.getType())) {
                if (m.getUrl() == null || m.getUrl().isBlank()) {
                    issues.add(RuleIssue.builder()
                            .ruleId(id())
                            .category(category())
                            .severity(defaultSeverity())
                            .targetType("MEDIA")
                            .targetId(m.getId())
                            .message("Tệp âm thanh không có đường dẫn hợp lệ.")
                            .suggestion("Tải lại file âm thanh audio cho câu hỏi hoặc bài học.")
                            .confidence(1.0f)
                            .jumpTo("/teacher/courses/" + courseId + "/content")
                            .build());
                } else if (!vocabPronunciationOnlyAudioIds.contains(m.getId()) && m.getDurationSec() != null) {
                    if (m.getDurationSec() < minSec || m.getDurationSec() > maxSec) {
                        issues.add(RuleIssue.builder()
                                .ruleId(id())
                                .category(category())
                                .severity(defaultSeverity())
                                .targetType("MEDIA")
                                .targetId(m.getId())
                                .message(String.format("Thời lượng âm thanh (%ds) nằm ngoài khoảng cho phép (%d–%ds).",
                                        m.getDurationSec(), minSec, maxSec))
                                .suggestion("Đảm bảo file âm thanh không quá ngắn hoặc quá dài bất thường.")
                                .confidence(0.95f)
                                .jumpTo("/teacher/courses/" + courseId + "/content")
                                .build());
                    }
                }
            }
        }

        return issues;
    }

    /**
     * Xác định các file âm thanh chỉ dùng để phát âm từng từ vựng (UK/US).
     * Phát âm từ đơn thường chỉ dài 0–1s nên không áp ngưỡng minSec/maxSec của câu nghe Listening.
     */
    private Set<String> resolveVocabPronunciationOnlyAudioIds(ModerationContext ctx) {
        Set<String> vocabWordAudioIds = new HashSet<>();
        if (ctx.getVocabWords() != null) {
            for (VocabWord vw : ctx.getVocabWords()) {
                addMediaId(vocabWordAudioIds, vw.getAudioUk());
                addMediaId(vocabWordAudioIds, vw.getAudioUs());
            }
        }
        if (vocabWordAudioIds.isEmpty()) {
            return Collections.emptySet();
        }

        Set<String> nonWordAudioIds = new HashSet<>();
        if (ctx.getQuestions() != null) {
            for (Question q : ctx.getQuestions()) {
                addMediaId(nonWordAudioIds, q.getAudio());
            }
        }
        if (ctx.getPassages() != null) {
            for (Passage p : ctx.getPassages()) {
                addMediaId(nonWordAudioIds, p.getAudio());
            }
        }
        if (ctx.getAudioByPassage() != null) {
            for (MediaAsset audio : ctx.getAudioByPassage().values()) {
                addMediaId(nonWordAudioIds, audio);
            }
        }
        if (ctx.getVocabExamples() != null) {
            for (VocabExample ve : ctx.getVocabExamples()) {
                addMediaId(nonWordAudioIds, ve.getAudio());
            }
        }
        if (ctx.getVocabWords() != null) {
            for (VocabWord vw : ctx.getVocabWords()) {
                if (vw.getId() != null) {
                    for (VocabExample ve : ctx.getWordExamples(vw.getId())) {
                        addMediaId(nonWordAudioIds, ve.getAudio());
                    }
                }
            }
        }

        vocabWordAudioIds.removeAll(nonWordAudioIds);
        return vocabWordAudioIds;
    }

    private void addMediaId(Set<String> target, MediaAsset asset) {
        if (asset != null && asset.getId() != null && !asset.getId().isBlank()) {
            target.add(asset.getId());
        }
    }
}
