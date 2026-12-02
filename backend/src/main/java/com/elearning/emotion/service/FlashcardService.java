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
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class FlashcardService {

    private final ContentItemRepository contentItemRepository;
    private final VocabSetItemRepository vocabSetItemRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final OrderRepository orderRepository;
    private final CourseRepository courseRepository;
    private final UserRepository userRepository;

    @Transactional(readOnly = true)
    public List<FlashcardSetSummaryDto> getAvailableVocabSets(String userId) {
        if (userId == null || userId.isBlank()) {
            return List.of();
        }

        User user = userRepository.findById(userId).orElse(null);
        if (user == null) {
            return List.of();
        }

        Set<String> accessibleCourseIds = resolveAccessibleCourseIds(userId, user);
        if (accessibleCourseIds.isEmpty()) {
            return List.of();
        }

        List<ContentItem> vocabSets = contentItemRepository.findVocabSetsByCourseIdsWithCourse(accessibleCourseIds);
        if (vocabSets.isEmpty()) {
            return List.of();
        }

        List<String> contentItemIds = vocabSets.stream().map(ContentItem::getId).toList();

        // 1. Đếm tổng số từ mỗi bộ
        Map<String, Integer> wordCountMap = vocabSetItemRepository.countWordsByContentItemIds(contentItemIds).stream()
                .collect(Collectors.toMap(
                        row -> (String) row[0],
                        row -> ((Number) row[1]).intValue(),
                        (existing, replacement) -> existing
                ));

        // 2. Lấy các từ mẫu (tối đa 5 từ mỗi bộ)
        List<Object[]> sampleRows = vocabSetItemRepository.findSampleWordsByContentItemIds(contentItemIds);
        Map<String, List<FlashcardSetSummaryDto.SampleWordDetail>> sampleDetailsMap = new HashMap<>();
        Map<String, List<String>> sampleWordsMap = new HashMap<>();

        for (Object[] row : sampleRows) {
            String ciId = (String) row[0];
            String word = (String) row[1];
            String meaningVi = (String) row[2];

            sampleDetailsMap.computeIfAbsent(ciId, k -> new ArrayList<>())
                    .add(new FlashcardSetSummaryDto.SampleWordDetail(word, meaningVi));
            sampleWordsMap.computeIfAbsent(ciId, k -> new ArrayList<>())
                    .add(word);
        }

        // 3. Gom và gán số thứ tự bộ theo từng khóa học
        Map<String, Integer> courseSetCounter = new HashMap<>();
        List<FlashcardSetSummaryDto> result = new ArrayList<>();

        for (ContentItem ci : vocabSets) {
            int count = wordCountMap.getOrDefault(ci.getId(), 0);
            if (count == 0) {
                continue; // Bỏ qua bộ rỗng
            }

            int setIndex = courseSetCounter.merge(ci.getCourse().getId(), 1, Integer::sum);
            List<String> sampleWords = sampleWordsMap.getOrDefault(ci.getId(), List.of());
            List<FlashcardSetSummaryDto.SampleWordDetail> sampleDetails = sampleDetailsMap.getOrDefault(ci.getId(), List.of());

            String rawTitle = ci.getTitle();
            String displayTitle = rawTitle;
            if (displayTitle == null || displayTitle.trim().equals("Từ vựng: Flashcards")
                    || displayTitle.trim().equals("Flashcards") || displayTitle.trim().equals("Bộ từ vựng")) {
                displayTitle = "Bộ từ #" + setIndex + (sampleWords.isEmpty() ? "" : ": " + String.join(", ", sampleWords.stream().limit(3).toList()) + "...");
            } else if (!displayTitle.contains("#" + setIndex)) {
                displayTitle = displayTitle + " (Bộ #" + setIndex + ")";
            }

            String description = "Khóa học \"" + ci.getCourse().getTitle() + "\" • Gồm: "
                    + (sampleWords.isEmpty() ? "..." : String.join(", ", sampleWords) + "...");

            String badge = ci.getCourse().getTitle() + " • Bộ #" + setIndex;

            result.add(new FlashcardSetSummaryDto(
                    "COURSE_SET_" + ci.getId(),
                    ci.getId(),
                    displayTitle,
                    rawTitle,
                    ci.getCourse().getId(),
                    ci.getCourse().getTitle(),
                    setIndex,
                    description,
                    "COURSE",
                    badge,
                    count,
                    sampleWords,
                    sampleDetails
            ));
        }

        return result;
    }

    /**
     * Xác định tập các khóa học mà người dùng hiện tại được phép lấy bộ từ vựng để ôn tập:
     * - Học viên: các khóa học đã đăng ký học / đã thanh toán còn hiệu lực và đang xuất bản.
     * - Giảng viên (ở giao diện học viên): toàn bộ khóa học của chính giảng viên đó + các khóa đã đăng ký học.
     */
    private Set<String> resolveAccessibleCourseIds(String userId, User user) {
        LocalDateTime now = LocalDateTime.now();
        Set<String> expiredCourseIds = new HashSet<>();
        Set<String> accessibleCourseIds = new LinkedHashSet<>();

        List<Enrollment> enrollments = enrollmentRepository.findByUserId(userId);
        if (enrollments != null) {
            for (Enrollment e : enrollments) {
                if (e == null || e.getCourse() == null) continue;
                Course course = e.getCourse();
                if (e.getExpiresAt() != null && e.getExpiresAt().isBefore(now)) {
                    expiredCourseIds.add(course.getId());
                    continue;
                }
                if (isLearnableEnrolledCourse(course)) {
                    accessibleCourseIds.add(course.getId());
                }
            }
        }

        List<Order> paidOrders = orderRepository.findByUserIdAndStatus(userId, "PAID");
        if (paidOrders != null) {
            for (Order order : paidOrders) {
                if (order == null || order.getCourse() == null) continue;
                Course course = order.getCourse();
                if (!expiredCourseIds.contains(course.getId()) && isLearnableEnrolledCourse(course)) {
                    accessibleCourseIds.add(course.getId());
                }
            }
        }

        if ("TEACHER".equalsIgnoreCase(user.getRole())) {
            List<Course> ownedCourses = courseRepository.findByTeacherId(userId);
            if (ownedCourses != null) {
                for (Course owned : ownedCourses) {
                    if (owned != null && !isInternalBankProfile(owned.getProfile())) {
                        accessibleCourseIds.add(owned.getId());
                    }
                }
            }
        }

        return accessibleCourseIds;
    }

    private boolean isLearnableEnrolledCourse(Course course) {
        return course != null
                && "PUBLISHED".equalsIgnoreCase(course.getStatus())
                && !isInternalBankProfile(course.getProfile());
    }

    private boolean isInternalBankProfile(String profile) {
        return "EXAM".equalsIgnoreCase(profile) || "BANK".equalsIgnoreCase(profile);
    }
}
