package com.elearning.emotion.moderation.rule.txt;

import com.elearning.emotion.entity.Course;
import com.elearning.emotion.entity.Question;
import com.elearning.emotion.moderation.client.LanguageToolClient;
import com.elearning.emotion.moderation.client.LanguageToolMatchDto;
import com.elearning.emotion.moderation.model.ModerationContext;
import com.elearning.emotion.moderation.model.RuleIssue;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.util.Collections;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

class Txt11LanguageToolRuleTest {

    @Test
    void testMixedEnglishTranscriptAndMultilineVietnameseExplanationExcludesVietnamese() {
        LanguageToolClient client = mock(LanguageToolClient.class);
        when(client.isAvailable()).thenReturn(true);
        when(client.checkText(anyString(), eq("en-US"))).thenReturn(Collections.emptyList());

        Question part1Question = Question.builder()
                .id("q-part1-6")
                .promptText("Q6:")
                .explanation("""
                        Transcript: (A) He's looking into a cabinet. (B) He's pouring liquid from a pitcher. (C) He's wiping his hands on his apron. (D) He's turning the handle of a machine.
                        Đáp án đúng: B
                        Dịch nghĩa từng đáp án: (A) Anh ấy đang nhìn vào một cái tủ. (B) Anh ấy đang rót chất lỏng từ một cái bình. (C) Anh ấy đang lau tay trên tạp dề của mình. (D) Anh ấy đang xoay tay cầm của một cái máy.
                        Nhìn vào bức tranh → chọn đáp án B""")
                .build();

        ModerationContext ctx = ModerationContext.builder()
                .course(Course.builder().id("c-1").build())
                .questions(List.of(part1Question))
                .build();

        Txt11_LanguageToolSpellingRule rule = new Txt11_LanguageToolSpellingRule(client);
        List<RuleIssue> issues = rule.evaluate(ctx);

        assertTrue(issues.isEmpty());
        ArgumentCaptor<String> checkedCaptor = ArgumentCaptor.forClass(String.class);
        verify(client, times(1)).checkText(checkedCaptor.capture(), eq("en-US"));
        String checked = checkedCaptor.getValue();
        assertTrue(checked.contains("He's pouring liquid from a pitcher."));
        assertFalse(checked.contains("Đáp án đúng"));
        assertFalse(checked.contains("tạp dề"));
        assertFalse(checked.contains("bức tranh"));
    }

    @Test
    void testPureVietnameseMultilineAndPart5BlankSentencesAreSkipped() {
        LanguageToolClient client = mock(LanguageToolClient.class);
        when(client.isAvailable()).thenReturn(true);

        Question viOnly = Question.builder()
                .id("q-vi")
                .promptText("Chọn đáp án đúng:\nCâu hỏi đọc hiểu")
                .explanation("Đáp án đúng là A.\nCâu này kiểm tra thì quá khứ đơn.")
                .build();

        Question part5Blank = Question.builder()
                .id("q-blank")
                .promptText("Ms. Chen ______ the financial report before Friday's board meeting.")
                .explanation("Chỗ trống cần động từ chia ở thì tương lai đơn.")
                .build();

        ModerationContext ctx = ModerationContext.builder()
                .course(Course.builder().id("c-1").build())
                .questions(List.of(viOnly, part5Blank))
                .build();

        Txt11_LanguageToolSpellingRule rule = new Txt11_LanguageToolSpellingRule(client);
        List<RuleIssue> issues = rule.evaluate(ctx);

        assertTrue(issues.isEmpty());
        verify(client, never()).checkText(anyString(), anyString());
    }

    @Test
    void testReadableVietnameseMessageWithSnippetAndMax5Suggestions() {
        LanguageToolClient client = mock(LanguageToolClient.class);
        when(client.isAvailable()).thenReturn(true);

        String englishExplanation = "Transcript: Please recieve the packge before noon.";
        int offset1 = englishExplanation.indexOf("recieve");
        int offset2 = englishExplanation.indexOf("packge");

        when(client.checkText(eq(englishExplanation), eq("en-US"))).thenReturn(List.of(
                LanguageToolMatchDto.builder()
                        .ruleId("MORFOLOGIK_RULE_EN_US")
                        .issueType("misspelling")
                        .message("Possible spelling mistake found.")
                        .offset(offset1)
                        .length("recieve".length())
                        .replacements(List.of("receive", "relieve", "repave", "deceive", "perceive", "achieve", "retrieve"))
                        .build(),
                LanguageToolMatchDto.builder()
                        .ruleId("MORFOLOGIK_RULE_EN_US")
                        .issueType("misspelling")
                        .message("Possible spelling mistake found.")
                        .offset(offset2)
                        .length("packge".length())
                        .replacements(List.of("package"))
                        .build()
        ));

        Question q = Question.builder()
                .id("q-err")
                .promptText("Q1:")
                .explanation(englishExplanation)
                .build();

        ModerationContext ctx = ModerationContext.builder()
                .course(Course.builder().id("c-1").build())
                .questions(List.of(q))
                .build();

        Txt11_LanguageToolSpellingRule rule = new Txt11_LanguageToolSpellingRule(client);
        List<RuleIssue> issues = rule.evaluate(ctx);

        assertEquals(1, issues.size());
        RuleIssue issue = issues.get(0);
        assertTrue(issue.getMessage().contains("Lời giải thích"));
        assertTrue(issue.getMessage().contains("recieve"));
        assertTrue(issue.getMessage().contains("sai chính tả"));
        assertFalse(issue.getMessage().contains("Possible spelling mistake found."));
        assertEquals("Gợi ý sửa cho \"recieve\": receive, relieve, repave, deceive, perceive, ...", issue.getSuggestion());
        assertTrue(issue.getEvidence().contains("\"recieve\""));
        assertTrue(issue.getEvidence().contains("\"packge\""));
    }
}
