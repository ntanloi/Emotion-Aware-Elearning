package com.elearning.emotion.moderation.rule.voc;

import com.elearning.emotion.entity.VocabWord;
import com.elearning.emotion.moderation.model.ModerationContext;
import com.elearning.emotion.moderation.model.RuleIssue;
import com.elearning.emotion.moderation.model.Severity;
import com.elearning.emotion.moderation.rule.ModerationRule;
import org.springframework.stereotype.Component;

import java.util.*;

@Component
public class Voc02_PartOfSpeechRule implements ModerationRule {

    public static final Set<String> VALID_SHORT_POS = Set.of(
            "n", "v", "adj", "adv", "prep", "conj", "pron", "det", "interj", "phr"
    );

    private static final Set<String> VALID_POS = new HashSet<>(Arrays.asList(
            "n", "v", "adj", "adv", "prep", "conj", "pron", "det", "interj", "phr",
            "noun", "verb", "adjective", "adverb", "preposition", "conjunction", "pronoun", "determiner", "interjection", "phrase"
    ));

    public static String normalizePartOfSpeech(String raw) {
        if (raw == null) return null;
        String trimmed = raw.trim();
        if (trimmed.isEmpty()) return "";
        String lower = trimmed.toLowerCase(Locale.ROOT);
        if (lower.endsWith(".")) {
            String withoutDot = lower.substring(0, lower.length() - 1);
            if (VALID_SHORT_POS.contains(withoutDot)) {
                return withoutDot;
            }
        }
        if (VALID_POS.contains(lower)) {
            return lower;
        }
        return trimmed;
    }

    public static boolean isValidPartOfSpeech(String pos) {
        if (pos == null || pos.trim().isBlank()) return false;
        return VALID_POS.contains(pos.trim().toLowerCase(Locale.ROOT));
    }

    public static List<String> filterSynonyms(String rawFilter) {
        if (rawFilter == null || rawFilter.isBlank()) return List.of();
        String key = rawFilter.trim().toLowerCase(Locale.ROOT);
        if (key.endsWith(".")) {
            key = key.substring(0, key.length() - 1);
        }
        return switch (key) {
            case "n", "noun" -> List.of("n", "n.", "noun");
            case "v", "verb" -> List.of("v", "v.", "verb");
            case "adj", "adjective" -> List.of("adj", "adj.", "adjective");
            case "adv", "adverb" -> List.of("adv", "adv.", "adverb");
            case "prep", "preposition" -> List.of("prep", "prep.", "preposition");
            case "conj", "conjunction" -> List.of("conj", "conj.", "conjunction");
            case "pron", "pronoun" -> List.of("pron", "pron.", "pronoun");
            case "det", "determiner" -> List.of("det", "det.", "determiner");
            case "interj", "interjection" -> List.of("interj", "interj.", "interjection");
            case "phr", "phrase" -> List.of("phr", "phr.", "phrase");
            default -> List.of(key);
        };
    }

    @Override
    public String id() { return "VOC-02"; }

    @Override
    public String category() { return "CONTENT"; }

    @Override
    public Severity defaultSeverity() { return Severity.ERROR; }

    @Override
    public List<RuleIssue> evaluate(ModerationContext ctx) {
        List<RuleIssue> issues = new ArrayList<>();
        if (ctx.getVocabWords() == null) return issues;

        for (VocabWord vw : ctx.getVocabWords()) {
            String pos = vw.getPartOfSpeech();
            if (pos == null || pos.trim().isBlank() || !VALID_POS.contains(pos.trim().toLowerCase())) {
                issues.add(RuleIssue.builder()
                        .ruleId(id())
                        .category(category())
                        .severity(defaultSeverity())
                        .targetType("VOCAB_WORD")
                        .targetId(vw.getId())
                        .message(String.format("Từ loại '%s' của từ '%s' không hợp lệ.",
                                pos != null ? pos : "(để trống)", vw.getWord() != null ? vw.getWord() : ""))
                        .suggestion("Chọn một trong các từ loại chuẩn: n, v, adj, adv, prep, conj, pron, det, interj, phr.")
                        .confidence(1.0f)
                        .jumpTo("/teacher/courses/" + ctx.getCourse().getId() + "/content")
                        .build());
            }
        }

        return issues;
    }
}
