package com.elearning.emotion.service;

import com.elearning.emotion.dto.FlashcardSetSummaryDto;
import com.elearning.emotion.entity.ContentItem;
import com.elearning.emotion.entity.Course;
import com.elearning.emotion.entity.Enrollment;
import com.elearning.emotion.entity.Order;
import com.elearning.emotion.entity.User;
import com.elearning.emotion.repository.ContentItemRepository;
import com.elearning.emotion.repository.CourseRepository;
import com.elearning.emotion.repository.EnrollmentRepository;
import com.elearning.emotion.repository.OrderRepository;
import com.elearning.emotion.repository.UserRepository;
import com.elearning.emotion.repository.VocabSetItemRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class FlashcardServiceTest {

    @Mock private ContentItemRepository contentItemRepository;
    @Mock private VocabSetItemRepository vocabSetItemRepository;
    @Mock private EnrollmentRepository enrollmentRepository;
    @Mock private OrderRepository orderRepository;
    @Mock private CourseRepository courseRepository;
    @Mock private UserRepository userRepository;

    @InjectMocks
    private FlashcardService flashcardService;

    private User student;
    private User teacher;
    private Course enrolledPublishedCourse;
    private Course expiredEnrolledCourse;
    private Course paidPublishedCourse;
    private Course teacherOwnDraftCourse;
    private Course hiddenEnrolledCourse;

    @BeforeEach
    void setUp() {
        student = User.builder().id("stu-1").role("STUDENT").fullName("Student").email("stu@test.vn").passwordHash("x").build();
        teacher = User.builder().id("tch-1").role("TEACHER").fullName("Teacher").email("tch@test.vn").passwordHash("x").build();

        enrolledPublishedCourse = Course.builder().id("c-enrolled").title("Enrolled Course").status("PUBLISHED").profile("TOPIC").build();
        expiredEnrolledCourse = Course.builder().id("c-expired").title("Expired Course").status("PUBLISHED").profile("TOPIC").build();
        paidPublishedCourse = Course.builder().id("c-paid").title("Paid Course").status("PUBLISHED").profile("TOPIC").build();
        teacherOwnDraftCourse = Course.builder().id("c-owned-draft").title("Teacher Own Draft").status("DRAFT").profile("TOPIC").teacher(teacher).build();
        hiddenEnrolledCourse = Course.builder().id("c-hidden").title("Hidden Course").status("HIDDEN").profile("TOPIC").build();
    }

    @Test
    @DisplayName("Học viên chỉ nhận bộ từ vựng từ khóa đã đăng ký/mua còn hạn và đang xuất bản")
    void getAvailableVocabSets_StudentReceivesEnrolledAndPaidCoursesOnly() {
        when(userRepository.findById("stu-1")).thenReturn(Optional.of(student));
        when(enrollmentRepository.findByUserId("stu-1")).thenReturn(List.of(
                Enrollment.builder().id("e1").user(student).course(enrolledPublishedCourse).build(),
                Enrollment.builder().id("e2").user(student).course(expiredEnrolledCourse)
                        .expiresAt(LocalDateTime.now().minusDays(1)).build(),
                Enrollment.builder().id("e3").user(student).course(hiddenEnrolledCourse).build()
        ));
        when(orderRepository.findByUserIdAndStatus("stu-1", "PAID")).thenReturn(List.of(
                Order.builder().id("o1").user(student).course(paidPublishedCourse).status("PAID").build(),
                Order.builder().id("o2").user(student).course(expiredEnrolledCourse).status("PAID").build()
        ));

        ContentItem set1 = ContentItem.builder().id("ci-1").course(enrolledPublishedCourse).sectionCode("VOCAB").type("VOCAB_SET").title("Bộ 1").build();
        when(contentItemRepository.findVocabSetsByCourseIdsWithCourse(anyCollection())).thenReturn(List.of(set1));
        when(vocabSetItemRepository.countWordsByContentItemIds(anyList())).thenReturn(List.<Object[]>of(new Object[]{"ci-1", 10L}));
        when(vocabSetItemRepository.findSampleWordsByContentItemIds(anyList())).thenReturn(List.<Object[]>of(new Object[]{"ci-1", "contract", "hợp đồng"}));

        List<FlashcardSetSummaryDto> result = flashcardService.getAvailableVocabSets("stu-1");

        assertEquals(1, result.size());
        assertEquals("ci-1", result.get(0).contentItemId());

        @SuppressWarnings("unchecked")
        ArgumentCaptor<Collection<String>> courseIdsCaptor = ArgumentCaptor.forClass(Collection.class);
        verify(contentItemRepository).findVocabSetsByCourseIdsWithCourse(courseIdsCaptor.capture());
        Collection<String> queriedIds = courseIdsCaptor.getValue();
        assertTrue(queriedIds.contains("c-enrolled"));
        assertTrue(queriedIds.contains("c-paid"));
        assertFalse(queriedIds.contains("c-expired"));
        assertFalse(queriedIds.contains("c-hidden"));
        verify(courseRepository, never()).findByTeacherId(anyString());
    }

    @Test
    @DisplayName("Học viên chưa đăng ký khóa học nào trả về danh sách rỗng mà không query toàn bộ bộ từ")
    void getAvailableVocabSets_StudentWithoutEnrollmentsReturnsEmpty() {
        when(userRepository.findById("stu-1")).thenReturn(Optional.of(student));
        when(enrollmentRepository.findByUserId("stu-1")).thenReturn(List.of());
        when(orderRepository.findByUserIdAndStatus("stu-1", "PAID")).thenReturn(List.of());

        List<FlashcardSetSummaryDto> result = flashcardService.getAvailableVocabSets("stu-1");

        assertTrue(result.isEmpty());
        verify(contentItemRepository, never()).findVocabSetsByCourseIdsWithCourse(anyCollection());
    }

    @Test
    @DisplayName("Giảng viên nhận bộ từ vựng từ khóa của chính mình (mọi trạng thái) cộng với khóa đã đăng ký học")
    void getAvailableVocabSets_TeacherReceivesOwnedAndEnrolledCourses() {
        when(userRepository.findById("tch-1")).thenReturn(Optional.of(teacher));
        when(enrollmentRepository.findByUserId("tch-1")).thenReturn(List.of(
                Enrollment.builder().id("e-tch").user(teacher).course(enrolledPublishedCourse).build()
        ));
        when(orderRepository.findByUserIdAndStatus("tch-1", "PAID")).thenReturn(List.of());
        when(courseRepository.findByTeacherId("tch-1")).thenReturn(List.of(teacherOwnDraftCourse));

        ContentItem ownSet = ContentItem.builder().id("ci-own").course(teacherOwnDraftCourse).sectionCode("VOCAB").type("VOCAB_SET").title("Bộ của GV").build();
        ContentItem enrolledSet = ContentItem.builder().id("ci-enr").course(enrolledPublishedCourse).sectionCode("VOCAB").type("VOCAB_SET").title("Bộ đã mua").build();
        when(contentItemRepository.findVocabSetsByCourseIdsWithCourse(anyCollection())).thenReturn(List.of(ownSet, enrolledSet));
        when(vocabSetItemRepository.countWordsByContentItemIds(anyList())).thenReturn(List.<Object[]>of(
                new Object[]{"ci-own", 15L},
                new Object[]{"ci-enr", 20L}
        ));
        when(vocabSetItemRepository.findSampleWordsByContentItemIds(anyList())).thenReturn(List.of());

        List<FlashcardSetSummaryDto> result = flashcardService.getAvailableVocabSets("tch-1");

        assertEquals(2, result.size());

        @SuppressWarnings("unchecked")
        ArgumentCaptor<Collection<String>> courseIdsCaptor = ArgumentCaptor.forClass(Collection.class);
        verify(contentItemRepository).findVocabSetsByCourseIdsWithCourse(courseIdsCaptor.capture());
        Collection<String> queriedIds = courseIdsCaptor.getValue();
        assertTrue(queriedIds.contains("c-owned-draft"));
        assertTrue(queriedIds.contains("c-enrolled"));
    }
}
