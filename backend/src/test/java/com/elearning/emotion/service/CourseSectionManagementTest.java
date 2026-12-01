package com.elearning.emotion.service;

import com.elearning.emotion.entity.Course;
import com.elearning.emotion.entity.User;
import com.elearning.emotion.moderation.engine.CourseReadinessService;
import com.elearning.emotion.moderation.engine.ModerationContextBuilder;
import com.elearning.emotion.repository.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CourseSectionManagementTest {

    @Mock private CourseRepository courseRepository;
    @Mock private UserRepository userRepository;
    @Mock private MediaAssetRepository mediaAssetRepository;
    @Mock private ContentItemRepository contentItemRepository;
    @Mock private ToeicFormatAuditorService toeicFormatAuditorService;
    @Mock private CourseReviewLogRepository courseReviewLogRepository;
    @Mock private AuditService auditService;
    @Mock private NotificationService notificationService;
    @Mock private CourseReadinessService courseReadinessService;
    @Mock private ModerationRunRepository moderationRunRepository;
    @Mock private ModerationIssueRepository moderationIssueRepository;
    @Mock private ModerationIssueDecisionRepository moderationIssueDecisionRepository;
    @Mock private ModerationContextBuilder moderationContextBuilder;
    @Mock private ModerationAnalysisService moderationAnalysisService;
    @Mock private HtmlSanitizerService htmlSanitizerService;

    private CourseService courseService;
    private Course course;

    @BeforeEach
    void setUp() {
        courseService = new CourseService(
                courseRepository,
                userRepository,
                mediaAssetRepository,
                contentItemRepository,
                toeicFormatAuditorService,
                courseReviewLogRepository,
                auditService,
                notificationService,
                new ObjectMapper(),
                courseReadinessService,
                moderationRunRepository,
                moderationIssueRepository,
                moderationIssueDecisionRepository,
                moderationContextBuilder,
                moderationAnalysisService,
                htmlSanitizerService,
                null,
                null
        );

        User teacher = User.builder().id("teacher-1").fullName("Giang vien A").build();
        course = Course.builder()
                .id("course-1")
                .title("Toeic Cap Toc")
                .profile("TOPIC")
                .status("DRAFT")
                .teacher(teacher)
                .build();
    }

    @Test
    @DisplayName("addSection saves standard section on Course without creating any ContentGroup")
    void addSection_enablesStandardSectionOnly() {
        when(courseRepository.findById("course-1")).thenReturn(Optional.of(course));
        when(courseRepository.save(any(Course.class))).thenAnswer(inv -> inv.getArgument(0));

        List<String> first = courseService.addSection("teacher-1", "course-1", "vocab");
        List<String> second = courseService.addSection("teacher-1", "course-1", "PART1");
        // Duplicate add should be idempotent without extra save
        List<String> duplicate = courseService.addSection("teacher-1", "course-1", "VOCAB");

        assertEquals(List.of("VOCAB"), first);
        assertEquals(List.of("VOCAB", "PART1"), second);
        assertEquals(List.of("VOCAB", "PART1"), duplicate);
        assertEquals("VOCAB,PART1", course.getEnabledSections());
        verify(courseRepository, times(2)).save(course);
    }

    @Test
    @DisplayName("addSection rejects invalid or custom section code")
    void addSection_rejectsNonStandardCode() {
        assertThrows(IllegalArgumentException.class,
                () -> courseService.addSection("teacher-1", "course-1", "CUSTOM_123"));
        assertThrows(IllegalArgumentException.class,
                () -> courseService.addSection("teacher-1", "course-1", "INVALID"));
        verifyNoInteractions(courseRepository);
    }

    @Test
    @DisplayName("removeEnabledSection removes section cleanly and nullifies empty string")
    void removeEnabledSection_updatesCourse() {
        course.setEnabledSections("VOCAB,PART1");
        when(courseRepository.save(any(Course.class))).thenAnswer(inv -> inv.getArgument(0));

        assertTrue(courseService.removeEnabledSection(course, "vocab"));
        assertEquals("PART1", course.getEnabledSections());

        assertTrue(courseService.removeEnabledSection(course, "PART1"));
        assertNull(course.getEnabledSections());

        assertFalse(courseService.removeEnabledSection(course, "PART2"));
    }

    @Test
    @DisplayName("SectionCodes parses, normalizes, deduplicates and joins standard codes")
    void sectionCodes_parseAndJoin() {
        Set<String> parsed = SectionCodes.parseCodes(" vocab , PART1, INVALID, part1 , PART5 ");
        assertEquals(List.of("VOCAB", "PART1", "PART5"), List.copyOf(parsed));
        assertEquals("VOCAB,PART1,PART5", SectionCodes.joinCodes(parsed));
        assertNull(SectionCodes.joinCodes(List.of()));
        assertTrue(SectionCodes.isStandard("part1"));
        assertFalse(SectionCodes.isStandard("CUSTOM_1"));
    }
}
