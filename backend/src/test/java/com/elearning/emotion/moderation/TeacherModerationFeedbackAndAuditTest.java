package com.elearning.emotion.moderation;

import com.elearning.emotion.dto.moderation.ItemAuditResultDto;
import com.elearning.emotion.dto.moderation.ModerationIssueDetailDto;
import com.elearning.emotion.entity.*;
import com.elearning.emotion.moderation.engine.ModerationContextBuilder;
import com.elearning.emotion.moderation.engine.ModerationTargetResolver;
import com.elearning.emotion.moderation.engine.ModerationTargetResolver.ResolvedIssueTarget;
import com.elearning.emotion.moderation.engine.RuleRegistry;
import com.elearning.emotion.moderation.model.ModerationContext;
import com.elearning.emotion.moderation.model.RuleIssue;
import com.elearning.emotion.moderation.model.Severity;
import com.elearning.emotion.moderation.rule.ModerationRule;
import com.elearning.emotion.repository.*;
import com.elearning.emotion.service.CourseAccessService;
import com.elearning.emotion.service.TeacherItemAuditService;
import com.elearning.emotion.service.TeacherModerationFeedbackService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TeacherModerationFeedbackAndAuditTest {

    @Mock
    private CourseRepository courseRepository;
    @Mock
    private CourseAccessService courseAccessService;
    @Mock
    private ModerationRunRepository moderationRunRepository;
    @Mock
    private ModerationIssueRepository moderationIssueRepository;
    @Mock
    private ModerationIssueDecisionRepository moderationIssueDecisionRepository;
    @Mock
    private ModerationContextBuilder moderationContextBuilder;
    @Mock
    private ContentItemRepository contentItemRepository;
    @Mock
    private RuleRegistry ruleRegistry;

    @Test
    @DisplayName("ModerationTargetResolver resolves multiple vocab sets, empty groups, media, passage, and question accurately")
    void testTargetResolver() {
        Course course = Course.builder().id("course-1").title("TOEIC Course").build();
        ContentGroup emptyGroup = ContentGroup.builder()
                .id("grp-empty")
                .course(course)
                .sectionCode("PART2")
                .title("Nhóm Part 2")
                .build();

        ContentItem vocabSet1 = ContentItem.builder()
                .id("item-v1").course(course).sectionCode("VOCAB").type("VOCAB_SET").title("Nhóm 1").build();
        ContentItem vocabSet2 = ContentItem.builder()
                .id("item-v2").course(course).sectionCode("VOCAB").type("VOCAB_SET").title("Nhóm 2").build();

        MediaAsset wordImage = MediaAsset.builder().id("media-airport-img").url("https://cdn/img.jpg").build();
        VocabWord airport = VocabWord.builder().id("word-airport").word("airport").image(wordImage).build();
        VocabSetItem vsi2 = VocabSetItem.builder().id("vsi-2").contentItem(vocabSet2).word(airport).build();

        ModerationContext ctx = ModerationContext.builder()
                .course(course)
                .groups(List.of(emptyGroup))
                .items(List.of(vocabSet1, vocabSet2))
                .passages(Collections.emptyList())
                .questions(Collections.emptyList())
                .vocabSetItems(List.of(vsi2))
                .vocabWords(List.of(airport))
                .vocabExamples(Collections.emptyList())
                .build();

        ModerationTargetResolver resolver = ModerationTargetResolver.from(course, ctx);

        ResolvedIssueTarget vocTarget = resolver.resolve("VOCAB_WORD", "word-airport", "VOC-13");
        assertEquals("item-v2", vocTarget.contentItemId());
        assertEquals("VOCAB_WORD", vocTarget.anchorType());
        assertEquals("word-airport", vocTarget.anchorId());
        assertEquals("Nhóm 2", vocTarget.targetTitle());
        assertEquals("VOCAB", vocTarget.sectionCode());
        assertEquals("Từ: \"airport\"", vocTarget.anchorLabel());

        ResolvedIssueTarget mediaTarget = resolver.resolve("MEDIA", "media-airport-img", "MED-02");
        assertEquals("item-v2", mediaTarget.contentItemId());
        assertEquals("VOCAB_WORD", mediaTarget.anchorType());
        assertEquals("word-airport", mediaTarget.anchorId());
        assertEquals("Từ: \"airport\"", mediaTarget.anchorLabel());

        ResolvedIssueTarget emptyGroupTarget = resolver.resolve("GROUP", "grp-empty", "STR-08");
        assertNull(emptyGroupTarget.contentItemId());
        assertEquals("GROUP", emptyGroupTarget.anchorType());
        assertEquals("grp-empty", emptyGroupTarget.anchorId());
        assertEquals("PART2", emptyGroupTarget.sectionCode());
        assertEquals("Nhóm Part 2", emptyGroupTarget.targetTitle());
        assertEquals("Nhóm: \"Nhóm Part 2\"", emptyGroupTarget.anchorLabel());
    }

    @Test
    @DisplayName("getCourseRejectionIssues returns only NEED_FIX issues with resolved vocab/question anchors and masks DUP-02")
    void testGetCourseRejectionIssues() {
        User teacher = User.builder().id("teacher-1").fullName("GV").build();
        Course course = Course.builder().id("course-1").teacher(teacher).status("REJECTED").build();
        ModerationRun run = ModerationRun.builder().id("run-1").course(course).submittedAt(LocalDateTime.now()).build();

        ContentItem vocabSet2 = ContentItem.builder()
                .id("item-v2").course(course).sectionCode("VOCAB").type("VOCAB_SET").title("Nhóm 2").build();
        VocabWord airport = VocabWord.builder().id("word-airport").word("airport").build();
        VocabSetItem vsi2 = VocabSetItem.builder().id("vsi-2").contentItem(vocabSet2).word(airport).build();

        ModerationContext ctx = ModerationContext.builder()
                .course(course)
                .groups(Collections.emptyList())
                .items(List.of(vocabSet2))
                .passages(Collections.emptyList())
                .questions(Collections.emptyList())
                .vocabSetItems(List.of(vsi2))
                .vocabWords(List.of(airport))
                .vocabExamples(Collections.emptyList())
                .build();

        ModerationIssue vocIssue = ModerationIssue.builder()
                .id("i-1").issueKey("k-voc").ruleId("VOC-13").severity("WARNING")
                .targetType("VOCAB_WORD").targetId("word-airport")
                .message("Phiên âm IPA 'n' cho từ 'airport'").build();
        ModerationIssue dismissedIssue = ModerationIssue.builder()
                .id("i-2").issueKey("k-dismiss").ruleId("VOC-14").severity("INFO")
                .targetType("VOCAB_WORD").targetId("word-airport")
                .message("Từ vựng ít gặp").build();
        ModerationIssue dupIssue = ModerationIssue.builder()
                .id("i-3").issueKey("k-dup").ruleId("DUP-02").severity("ERROR")
                .targetType("COURSE").targetId("course-1")
                .message("Trùng với khóa học bí mật XYZ").build();

        when(courseRepository.findById("course-1")).thenReturn(Optional.of(course));
        when(courseAccessService.canManageOrModerate("teacher-1", course)).thenReturn(true);
        when(moderationRunRepository.findFirstByCourseIdOrderBySubmittedAtDesc("course-1")).thenReturn(Optional.of(run));
        when(moderationIssueRepository.findByRunId("run-1")).thenReturn(List.of(vocIssue, dismissedIssue, dupIssue));
        when(moderationIssueDecisionRepository.findByCourseId("course-1")).thenReturn(List.of(
                ModerationIssueDecision.builder().issueKey("k-voc").decision("NEED_FIX").note("Sửa IPA").build(),
                ModerationIssueDecision.builder().issueKey("k-dismiss").decision("DISMISS").build(),
                ModerationIssueDecision.builder().issueKey("k-dup").decision("NEED_FIX").build()
        ));
        when(moderationContextBuilder.buildContext(course)).thenReturn(ctx);

        TeacherModerationFeedbackService service = new TeacherModerationFeedbackService(
                courseRepository,
                courseAccessService,
                moderationRunRepository,
                moderationIssueRepository,
                moderationIssueDecisionRepository,
                moderationContextBuilder
        );

        List<ModerationIssueDetailDto> issues = service.getCourseRejectionIssues("course-1", "teacher-1");
        assertEquals(2, issues.size());
        assertEquals("item-v2", issues.get(0).getContentItemId());
        assertEquals("VOCAB_WORD", issues.get(0).getAnchorType());
        assertEquals("word-airport", issues.get(0).getAnchorId());
        assertEquals("VOCAB", issues.get(0).getSectionCode());
        assertEquals("Từ: \"airport\"", issues.get(0).getAnchorLabel());
        assertEquals("Sửa IPA", issues.get(0).getDecision().getNote());

        assertFalse(issues.get(1).getMessage().contains("bí mật XYZ"));
    }

    @Test
    @DisplayName("TeacherItemAuditService detects VOCAB_WORD rule failures inside a VOCAB_SET instead of falsely returning fixed=true")
    void testAuditItemMatchesVocabWord() {
        Course course = Course.builder().id("course-1").build();
        ContentItem vocabSet2 = ContentItem.builder()
                .id("item-v2").course(course).sectionCode("VOCAB").type("VOCAB_SET").title("Nhóm 2").build();
        VocabWord airport = VocabWord.builder().id("word-airport").word("airport").ipa("n").build();
        VocabSetItem vsi2 = VocabSetItem.builder().id("vsi-2").contentItem(vocabSet2).word(airport).build();

        ModerationContext ctx = ModerationContext.builder()
                .course(course)
                .groups(Collections.emptyList())
                .items(List.of(vocabSet2))
                .passages(Collections.emptyList())
                .questions(Collections.emptyList())
                .vocabSetItems(List.of(vsi2))
                .vocabWords(List.of(airport))
                .vocabExamples(Collections.emptyList())
                .build();

        ModerationRule voc04Rule = new ModerationRule() {
            @Override public String id() { return "VOC-04"; }
            @Override public String category() { return "LANGUAGE"; }
            @Override public Severity defaultSeverity() { return Severity.WARNING; }
            @Override public List<RuleIssue> evaluate(ModerationContext c) {
                return List.of(RuleIssue.builder()
                        .ruleId("VOC-04")
                        .severity(Severity.WARNING)
                        .targetType("VOCAB_WORD")
                        .targetId("word-airport")
                        .message("Phiên âm IPA 'n' của từ 'airport' không đúng định dạng.")
                        .build());
            }
        };

        when(contentItemRepository.findById("item-v2")).thenReturn(Optional.of(vocabSet2));
        when(moderationContextBuilder.buildContext(course)).thenReturn(ctx);
        when(ruleRegistry.getRule("VOC-04")).thenReturn(voc04Rule);

        TeacherItemAuditService auditService = new TeacherItemAuditService(
                contentItemRepository,
                moderationContextBuilder,
                ruleRegistry,
                courseAccessService
        );

        ItemAuditResultDto result = auditService.auditItem("teacher-1", "item-v2", "VOC-04");
        assertFalse(result.isFixed());
        assertEquals(1, result.getRemainingIssues().size());
        assertEquals("VOCAB_WORD", result.getRemainingIssues().get(0).getAnchorType());
        assertEquals("word-airport", result.getRemainingIssues().get(0).getAnchorId());
    }
}
