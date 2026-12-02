package com.elearning.emotion.service;

import com.elearning.emotion.config.RewardProperties;
import com.elearning.emotion.dto.ContentItemUpdateRequest;
import com.elearning.emotion.entity.*;
import com.elearning.emotion.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class SuspendedCourseOptionATest {

    @Mock private UserRepository userRepository;
    @Mock private EnrollmentRepository enrollmentRepository;
    @Mock private OrderRepository orderRepository;
    @Mock private EnrollmentLifecycleService enrollmentLifecycleService;

    @Mock private ContentItemRepository contentItemRepository;
    @Mock private MediaAssetRepository mediaAssetRepository;
    @Mock private VocabSetItemRepository vocabSetItemRepository;
    @Mock private VocabWordRepository vocabWordRepository;
    @Mock private CourseService courseService;
    @Mock private ContentGroupRepository contentGroupRepository;
    @Mock private ContentRevisionService contentRevisionService;
    @Mock private LessonAlertTicketRepository lessonAlertTicketRepository;

    @Mock private StudentWalletService studentWalletService;
    @Mock private OrderService orderService;
    @Mock private CourseRepository courseRepository;

    private CourseAccessService courseAccessService;
    private ContentItemService contentItemService;
    private WalletPurchaseService walletPurchaseService;

    private User teacher;
    private User enrolledStudent;
    private User outsiderStudent;
    private User moderator;
    private Course suspendedCourse;

    @BeforeEach
    void setUp() {
        teacher = User.builder().id("teacher-1").role("TEACHER").status("ACTIVE").build();
        enrolledStudent = User.builder().id("student-enrolled").role("STUDENT").status("ACTIVE").build();
        outsiderStudent = User.builder().id("student-outsider").role("STUDENT").status("ACTIVE").build();
        moderator = User.builder().id("mod-1").role("MODERATOR").status("ACTIVE").build();

        suspendedCourse = Course.builder()
                .id("course-susp-1")
                .teacher(teacher)
                .title("Suspended Quality Course")
                .price(new BigDecimal("500000"))
                .status("SUSPENDED")
                .enrollmentBlocked(true)
                .build();

        courseAccessService = new CourseAccessService(
                userRepository,
                enrollmentRepository,
                orderRepository,
                enrollmentLifecycleService
        );

        contentItemService = new ContentItemService(
                contentItemRepository,
                mediaAssetRepository,
                vocabSetItemRepository,
                vocabWordRepository,
                courseService,
                contentGroupRepository,
                new HtmlSanitizerService()
        );
        ReflectionTestUtils.setField(contentItemService, "contentRevisionService", contentRevisionService);
        ReflectionTestUtils.setField(contentItemService, "lessonAlertTicketRepository", lessonAlertTicketRepository);

        walletPurchaseService = new WalletPurchaseService(
                studentWalletService,
                orderService,
                orderRepository,
                courseRepository,
                enrollmentRepository,
                contentItemRepository,
                userRepository,
                new RewardProperties()
        );
    }

    @Test
    @DisplayName("Phương án A: Học viên đã ghi danh hoặc đã thanh toán vẫn xem và học được khóa SUSPENDED; người chưa mua bị chặn")
    void suspendedCoursePreservesAccessForEnrolledLearnersOnly() {
        when(userRepository.findById("student-enrolled")).thenReturn(Optional.of(enrolledStudent));
        when(enrollmentRepository.existsByUserIdAndCourseId("student-enrolled", "course-susp-1")).thenReturn(true);
        when(orderRepository.existsByUserIdAndCourseIdAndStatus("student-enrolled", "course-susp-1", "PAID")).thenReturn(true);
        when(enrollmentRepository.findByUserIdAndCourseId("student-enrolled", "course-susp-1")).thenReturn(Optional.empty());

        assertDoesNotThrow(() -> courseAccessService.validateCanView("student-enrolled", suspendedCourse));
        assertDoesNotThrow(() -> courseAccessService.validateCanLearn("student-enrolled", suspendedCourse));
        assertTrue(courseAccessService.canLearn("student-enrolled", suspendedCourse));

        // Người chưa đăng ký bị chặn
        when(userRepository.findById("student-outsider")).thenReturn(Optional.of(outsiderStudent));
        when(enrollmentRepository.existsByUserIdAndCourseId("student-outsider", "course-susp-1")).thenReturn(false);
        when(orderRepository.existsByUserIdAndCourseIdAndStatus("student-outsider", "course-susp-1", "PAID")).thenReturn(false);

        assertThrows(SecurityException.class, () -> courseAccessService.validateCanView("student-outsider", suspendedCourse));
        assertFalse(courseAccessService.canLearn("student-outsider", suspendedCourse));

        // Học viên ghi danh đã hết hạn trên khóa SUSPENDED vẫn bị chặn học tiếp
        when(enrollmentRepository.findByUserIdAndCourseId("student-enrolled", "course-susp-1"))
                .thenReturn(Optional.of(Enrollment.builder().expiresAt(LocalDateTime.now().minusDays(1)).build()));
        assertThrows(IllegalArgumentException.class, () -> courseAccessService.validateCanLearn("student-enrolled", suspendedCourse));

        // Kiểm duyệt viên và giảng viên chủ khóa vẫn xem được
        when(userRepository.findById("mod-1")).thenReturn(Optional.of(moderator));
        assertDoesNotThrow(() -> courseAccessService.validateCanView("mod-1", suspendedCourse));
        when(userRepository.findById("teacher-1")).thenReturn(Optional.of(teacher));
        assertDoesNotThrow(() -> courseAccessService.validateCanView("teacher-1", suspendedCourse));
    }

    @Test
    @DisplayName("Phương án A: Khóa SUSPENDED bị chặn mua mới bằng ví học viên")
    void suspendedCourseBlocksNewWalletPurchase() {
        when(courseRepository.findById("course-susp-1")).thenReturn(Optional.of(suspendedCourse));

        IllegalStateException ex = assertThrows(IllegalStateException.class,
                () -> walletPurchaseService.purchase("student-outsider", "course-susp-1", true));
        assertTrue(ex.getMessage().contains("đình chỉ"));
    }

    @Test
    @DisplayName("Phương án A: Giảng viên được sửa đúng bài học đang có ticket dù khóa SUSPENDED, nhưng bị chặn sửa/xóa bài khác")
    void suspendedCourseAllowsUpdatingOnlyTicketedLesson() {
        MediaAsset newMedia = MediaAsset.builder().id("media-new").type("VIDEO").url("https://cdn.example/new.mp4").build();
        ContentItem ticketedLesson = ContentItem.builder()
                .id("item-ticket")
                .course(suspendedCourse)
                .type("VIDEO_LECTURE")
                .sectionCode("PART1")
                .title("Bài đang có ticket")
                .build();
        ContentItem otherLesson = ContentItem.builder()
                .id("item-other")
                .course(suspendedCourse)
                .type("VIDEO_LECTURE")
                .sectionCode("PART2")
                .title("Bài bình thường không có ticket")
                .build();

        when(contentItemRepository.findById("item-ticket")).thenReturn(Optional.of(ticketedLesson));
        when(contentItemRepository.findById("item-other")).thenReturn(Optional.of(otherLesson));
        when(lessonAlertTicketRepository.findFirstByContentItemIdAndStatusInOrderByCreatedAtDesc(
                eq("item-ticket"), anyList()))
                .thenReturn(Optional.of(LessonAlertTicket.builder().id("tk-1").status("ASSIGNED").build()));
        when(lessonAlertTicketRepository.findFirstByContentItemIdAndStatusInOrderByCreatedAtDesc(
                eq("item-other"), anyList()))
                .thenReturn(Optional.empty());
        when(mediaAssetRepository.findById("media-new")).thenReturn(Optional.of(newMedia));
        when(contentItemRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        doThrow(new IllegalStateException("Khóa học đang bị đình chỉ (SUSPENDED)"))
                .when(courseService).validateCanModifyCourseContent(suspendedCourse);

        // Sửa đúng bài có ticket -> THÀNH CÔNG & lưu lịch sử phiên bản
        ContentItem updated = contentItemService.update("teacher-1", "item-ticket",
                new ContentItemUpdateRequest(null, null, "media-new", "<p>Đã giải thích kỹ hơn</p>", null, null, null));
        assertEquals("media-new", updated.getVideoMedia().getId());
        verify(contentRevisionService).recordUpdateRevision(eq(updated), any(), any(), any(), any(), eq("teacher-1"), isNull());

        // Sửa bài khác không có ticket -> BỊ CHẶN
        assertThrows(IllegalStateException.class, () -> contentItemService.update("teacher-1", "item-other",
                new ContentItemUpdateRequest("Sửa tên", null, null, null, null, null, null)));

        // Xóa ngay cả bài có ticket -> VẪN BỊ CHẶN
        assertThrows(IllegalStateException.class, () -> contentItemService.delete("teacher-1", "item-ticket"));
    }
}
