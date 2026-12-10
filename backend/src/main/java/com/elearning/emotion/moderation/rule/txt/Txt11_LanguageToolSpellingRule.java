package com.elearning.emotion.moderation.rule.txt;

import com.elearning.emotion.entity.Question;
import com.elearning.emotion.moderation.client.LanguageToolClient;
import com.elearning.emotion.moderation.client.LanguageToolMatchDto;
import com.elearning.emotion.moderation.client.LanguageToolTextHelper;
import com.elearning.emotion.moderation.model.ModerationContext;
import com.elearning.emotion.moderation.model.RuleIssue;
import com.elearning.emotion.moderation.model.Severity;
import com.elearning.emotion.moderation.rule.ModerationRule;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;

@Component
@RequiredArgsConstructor
public class Txt11_LanguageToolSpellingRule implements ModerationRule {

    private record MatchedSegment(String fieldLabel, String sourceText, LanguageToolMatchDto match, String snippet) {}

    private final LanguageToolClient languageToolClient;

    @Override
    public String id() { return "TXT-11"; }

    @Override
    public String category() { return "LANGUAGE"; }

    @Override
    public Severity defaultSeverity() { return Severity.WARNING; }

    @Override
    public List<RuleIssue> evaluate(ModerationContext ctx) {
        List<RuleIssue> issues = new ArrayList<>();
        if (ctx.getQuestions() == null || ctx.getQuestions().isEmpty()) return issues;

        if (languageToolClient == null || !languageToolClient.isAvailable()) {
            return issues;
        }

        for (Question q : ctx.getQuestions()) {
            List<MatchedSegment> matchedSegments = new ArrayList<>();

            collectFieldMatches("Đề bài", q.getPromptText(), matchedSegments);
            collectFieldMatches("Lời giải thích", q.getExplanation(), matchedSegments);

            // SPEC mục 7.8 (TXT-11): "chỉ báo khi >= 2 lỗi trong một câu hỏi hoặc có lỗi nặng"
            boolean hasSevere = matchedSegments.stream().anyMatch(ms -> {
                LanguageToolMatchDto m = ms.match();
                return "grammar".equalsIgnoreCase(m.getIssueType())
                        || (m.getRuleId() != null && m.getRuleId().contains("AGREEMENT"));
            });

            if (matchedSegments.size() >= 2 || hasSevere) {
                MatchedSegment first = matchedSegments.get(0);
                String reasonVi = LanguageToolTextHelper.formatReasonVi(first.match(), first.snippet());
                String evidence = matchedSegments.stream()
                        .limit(3)
                        .map(ms -> "[" + ms.fieldLabel() + "] " + (ms.snippet().isEmpty() ? ms.match().getMessage() : "\"" + ms.snippet() + "\""))
                        .collect(Collectors.joining("; "));

                issues.add(RuleIssue.builder()
                        .ruleId(id())
                        .category(category())
                        .severity(defaultSeverity())
                        .targetType("QUESTION")
                        .targetId(q.getId())
                        .message(String.format("Phát hiện %d nghi vấn chính tả/ngữ pháp tiếng Anh (tại %s: %s).",
                                matchedSegments.size(), first.fieldLabel(), reasonVi))
                        .suggestion(LanguageToolTextHelper.formatTopReplacements(
                                "Gợi ý sửa",
                                first.snippet(),
                                first.match().getReplacements(),
                                "Rà soát lại chính tả và ngữ pháp phần tiếng Anh của câu hỏi (" + first.fieldLabel() + ")."))
                        .evidence(evidence)
                        .confidence(0.85f)
                        .jumpTo("/teacher/courses/" + ctx.getCourse().getId() + "/content")
                        .build());
            }
        }

        return issues;
    }

    private void collectFieldMatches(String fieldLabel, String rawText, List<MatchedSegment> out) {
        String englishText = LanguageToolTextHelper.extractEnglishForCheck(rawText);
        if (englishText.isBlank()) {
            return;
        }
        List<LanguageToolMatchDto> matches = languageToolClient.checkText(englishText, "en-US");
        if (matches == null || matches.isEmpty()) {
            return;
        }
        for (LanguageToolMatchDto m : matches) {
            if (LanguageToolTextHelper.isTrivialFormattingNoise(m)) {
                continue;
            }
            String snippet = LanguageToolTextHelper.extractSnippet(englishText, m);
            out.add(new MatchedSegment(fieldLabel, englishText, m, snippet));
        }
    }
}
