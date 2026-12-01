package com.elearning.emotion.moderation.rule.voc;

import com.elearning.emotion.entity.MediaAsset;
import com.elearning.emotion.entity.VocabWord;
import com.elearning.emotion.moderation.model.ModerationContext;
import com.elearning.emotion.moderation.model.RuleIssue;
import com.elearning.emotion.moderation.model.Severity;
import com.elearning.emotion.moderation.rule.ModerationRule;
import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;

/**
 * Kiểm tra từ vựng có ít nhất 1 file audio phát âm hợp lệ (UK hoặc US), không ràng buộc thời lượng tối thiểu.
 */
@Component
public class Voc12_WordAudioRequiredRule implements ModerationRule {

    @Override
    public String id() { return "VOC-12"; }

    @Override
    public String category() { return "CONTENT"; }

    @Override
    public Severity defaultSeverity() { return Severity.ERROR; }

    @Override
    public List<RuleIssue> evaluate(ModerationContext ctx) {
        List<RuleIssue> issues = new ArrayList<>();
        if (ctx.getVocabWords() == null || ctx.getVocabWords().isEmpty()) return issues;

        if (!isAudioCheckEnabled(ctx.getPolicy())) {
            return issues;
        }

        String courseId = ctx.getCourse() != null ? ctx.getCourse().getId() : "";
        for (VocabWord vw : ctx.getVocabWords()) {
            if (!hasValidAudio(vw.getAudioUk()) && !hasValidAudio(vw.getAudioUs())) {
                String wordLabel = vw.getWord() != null ? vw.getWord().trim() : "";
                issues.add(RuleIssue.builder()
                        .ruleId(id())
                        .category(category())
                        .severity(defaultSeverity())
                        .targetType("VOCAB_WORD")
                        .targetId(vw.getId())
                        .message(String.format("Từ vựng '%s' chưa có file âm thanh phát âm (UK/US).", wordLabel))
                        .suggestion("Bổ sung ít nhất 1 file audio phát âm giọng Anh-Anh (UK) hoặc Anh-Mỹ (US) cho từ vựng này.")
                        .confidence(1.0f)
                        .jumpTo("/teacher/courses/" + courseId + "/content")
                        .build());
            }
        }

        return issues;
    }

    private boolean isAudioCheckEnabled(JsonNode policy) {
        if (policy == null || !policy.has("sections") || !policy.path("sections").has("VOCAB")) {
            return true;
        }
        JsonNode vocabPolicy = policy.path("sections").path("VOCAB");
        if (vocabPolicy.has("requireAudio")) {
            return vocabPolicy.path("requireAudio").asBoolean(true);
        }
        if (vocabPolicy.has("recommendAudio")) {
            return vocabPolicy.path("recommendAudio").asBoolean(true);
        }
        return true;
    }

    private boolean hasValidAudio(MediaAsset asset) {
        return asset != null && asset.getUrl() != null && !asset.getUrl().isBlank();
    }
}
