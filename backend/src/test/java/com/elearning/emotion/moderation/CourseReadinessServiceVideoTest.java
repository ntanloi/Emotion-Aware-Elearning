package com.elearning.emotion.moderation;

import com.elearning.emotion.entity.*;
import com.elearning.emotion.moderation.engine.CourseReadinessService;
import com.elearning.emotion.moderation.engine.ModerationContextBuilder;
import com.elearning.emotion.moderation.engine.ModerationRunner;
import com.elearning.emotion.moderation.engine.RuleRegistry;
import com.elearning.emotion.moderation.model.ModerationContext;
import com.elearning.emotion.moderation.model.ReadinessReportDto;
import com.elearning.emotion.moderation.rule.str.Str06_PartVideoRequiredRule;
import com.elearning.emotion.moderation.rule.str.Str12_VideoDurationRule;
import com.elearning.emotion.repository.CourseRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CourseReadinessServiceVideoTest {

    @Mock
    private CourseRepository courseRepository;
    @Mock
    private ModerationContextBuilder contextBuilder;

    private CourseReadinessService courseReadinessService;
    private User teacher;
    private Course course;

    @BeforeEach
    void setUp() {
        RuleRegistry registry = new RuleRegistry(List.of(
                new Str06_PartVideoRequiredRule(),
                new Str12_VideoDurationRule()
        ));
        courseReadinessService = new CourseReadinessService(
                courseRepository,
                contextBuilder,
                registry,
                new ModerationRunner()
        );
        teacher = User.builder().id("teacher-1").fullName("Giang vien").build();
        course = Course.builder()
                .id("course-1")
                .teacher(teacher)
                .title("TOEIC Part 1")
                .profile("TOPIC")
                .status("DRAFT")
                .build();
    }

    @Test
    @DisplayName("VIDEO_LECTURE without videoMedia must report 0/1 (not met) and BLOCKED")
    void checkReadiness_emptyVideoLecture_isNotCountedAsMet() {
        ContentItem emptyVideoItem = ContentItem.builder()
                .id("item-video-1")
                .sectionCode("PART1")
                .type("VIDEO_LECTURE")
                .title("Video bai giang Part 1")
                .videoMedia(null)
                .build();

        ModerationContext ctx = ModerationContext.builder()
                .course(course)
                .profile("TOPIC")
                .policyVersion(1)
                .items(List.of(emptyVideoItem))
                .openedSections(Set.of("PART1"))
                .itemsBySection(Map.of("PART1", List.of(emptyVideoItem)))
                .groupsBySection(Collections.emptyMap())
                .itemsByGroup(Collections.emptyMap())
                .questionsByItem(Collections.emptyMap())
                .build();

        when(courseRepository.findById("course-1")).thenReturn(Optional.of(course));
        when(contextBuilder.buildContext(course)).thenReturn(ctx);

        ReadinessReportDto report = courseReadinessService.checkReadiness("course-1", "teacher-1");
        ReadinessReportDto.SectionReadinessDto part1 = report.getSections().stream()
                .filter(s -> "PART1".equals(s.getCode()))
                .findFirst()
                .orElseThrow();

        ReadinessReportDto.RequirementDto videoReq = part1.getRequirements().stream()
                .filter(r -> "video".equals(r.getKey()))
                .findFirst()
                .orElseThrow();

        assertFalse(emptyVideoItem.hasAttachedVideo());
        assertEquals(0, videoReq.getActual());
        assertEquals(1, videoReq.getRequired());
        assertFalse(videoReq.isMet());
        assertEquals("/teacher/content-items/item-video-1?focusRule=STR-12", videoReq.getJumpTo());
        assertEquals("BLOCKED", part1.getStatus());
        assertFalse(report.isCanSubmit());
    }

    @Test
    @DisplayName("VIDEO_LECTURE shorter than minDuration must report 0/1 and BLOCKED")
    void checkReadiness_shortVideo_isNotCountedAsMet() {
        MediaAsset shortMedia = MediaAsset.builder()
                .id("media-short")
                .type("VIDEO")
                .url("https://cdn.example.com/short.mp4")
                .durationSec(15)
                .build();
        ContentItem shortVideoItem = ContentItem.builder()
                .id("item-video-short")
                .sectionCode("PART1")
                .type("VIDEO_LECTURE")
                .title("Video ngan")
                .videoMedia(shortMedia)
                .build();

        ModerationContext ctx = ModerationContext.builder()
                .course(course)
                .profile("TOPIC")
                .policyVersion(1)
                .items(List.of(shortVideoItem))
                .openedSections(Set.of("PART1"))
                .itemsBySection(Map.of("PART1", List.of(shortVideoItem)))
                .groupsBySection(Collections.emptyMap())
                .itemsByGroup(Collections.emptyMap())
                .questionsByItem(Collections.emptyMap())
                .build();

        when(courseRepository.findById("course-1")).thenReturn(Optional.of(course));
        when(contextBuilder.buildContext(course)).thenReturn(ctx);

        ReadinessReportDto report = courseReadinessService.checkReadiness("course-1", "teacher-1");
        ReadinessReportDto.SectionReadinessDto part1 = report.getSections().stream()
                .filter(s -> "PART1".equals(s.getCode()))
                .findFirst()
                .orElseThrow();

        ReadinessReportDto.RequirementDto videoReq = part1.getRequirements().stream()
                .filter(r -> "video".equals(r.getKey()))
                .findFirst()
                .orElseThrow();

        assertEquals(0, videoReq.getActual());
        assertFalse(videoReq.isMet());
        assertEquals("BLOCKED", part1.getStatus());
    }

    @Test
    @DisplayName("VIDEO_LECTURE with valid media >= 30s and 6 questions reports 1/1 met and PASSED")
    void checkReadiness_validVideo_isCountedAsMet() {
        MediaAsset validMedia = MediaAsset.builder()
                .id("media-ok")
                .type("VIDEO")
                .url("https://cdn.example.com/ok.mp4")
                .durationSec(180)
                .build();
        ContentItem validVideoItem = ContentItem.builder()
                .id("item-video-ok")
                .sectionCode("PART1")
                .type("VIDEO_LECTURE")
                .title("Video dat chuan")
                .videoMedia(validMedia)
                .build();
        ContentItem practiceItem = ContentItem.builder()
                .id("item-practice-ok")
                .sectionCode("PART1")
                .type("PRACTICE_TEST")
                .title("Luyen tap Part 1")
                .build();
        List<Question> sixQuestions = List.of(
                Question.builder().id("q1").status("ACTIVE").build(),
                Question.builder().id("q2").status("ACTIVE").build(),
                Question.builder().id("q3").status("ACTIVE").build(),
                Question.builder().id("q4").status("ACTIVE").build(),
                Question.builder().id("q5").status("ACTIVE").build(),
                Question.builder().id("q6").status("ACTIVE").build()
        );

        ModerationContext ctx = ModerationContext.builder()
                .course(course)
                .profile("TOPIC")
                .policyVersion(1)
                .items(List.of(validVideoItem, practiceItem))
                .openedSections(Set.of("PART1"))
                .itemsBySection(Map.of("PART1", List.of(validVideoItem, practiceItem)))
                .groupsBySection(Collections.emptyMap())
                .itemsByGroup(Collections.emptyMap())
                .questionsByItem(Map.of("item-practice-ok", sixQuestions))
                .build();

        when(courseRepository.findById("course-1")).thenReturn(Optional.of(course));
        when(contextBuilder.buildContext(course)).thenReturn(ctx);

        ReadinessReportDto report = courseReadinessService.checkReadiness("course-1", "teacher-1");
        ReadinessReportDto.SectionReadinessDto part1 = report.getSections().stream()
                .filter(s -> "PART1".equals(s.getCode()))
                .findFirst()
                .orElseThrow();

        ReadinessReportDto.RequirementDto videoReq = part1.getRequirements().stream()
                .filter(r -> "video".equals(r.getKey()))
                .findFirst()
                .orElseThrow();

        assertTrue(validVideoItem.hasAttachedVideo());
        assertEquals(1, videoReq.getActual());
        assertTrue(videoReq.isMet());
        assertEquals("PASSED", part1.getStatus());
    }
}
