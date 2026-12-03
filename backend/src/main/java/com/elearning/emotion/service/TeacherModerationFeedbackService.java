package com.elearning.emotion.service;

import com.elearning.emotion.dto.moderation.ModerationDecisionDto;
import com.elearning.emotion.dto.moderation.ModerationIssueDetailDto;
import com.elearning.emotion.entity.Course;
import com.elearning.emotion.entity.ModerationIssue;
import com.elearning.emotion.entity.ModerationIssueDecision;
import com.elearning.emotion.entity.ModerationRun;
import com.elearning.emotion.moderation.engine.ModerationContextBuilder;
import com.elearning.emotion.moderation.engine.ModerationTargetResolver;
import com.elearning.emotion.moderation.engine.ModerationTargetResolver.ResolvedIssueTarget;
import com.elearning.emotion.moderation.model.ModerationContext;
import com.elearning.emotion.repository.CourseRepository;
import com.elearning.emotion.repository.ModerationIssueDecisionRepository;
import com.elearning.emotion.repository.ModerationIssueRepository;
import com.elearning.emotion.repository.ModerationRunRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class TeacherModerationFeedbackService {

    private static final String DUP02_MASKED_MSG =
            "Phát hiện câu hỏi hoặc đoạn văn có độ tương đồng cao với nội dung đã có trên hệ thống. Vui lòng kiểm tra và biên soạn lại.";

    private final CourseRepository courseRepository;
    private final CourseAccessService courseAccessService;
    private final ModerationRunRepository moderationRunRepository;
    private final ModerationIssueRepository moderationIssueRepository;
    private final ModerationIssueDecisionRepository moderationIssueDecisionRepository;
    private final ModerationContextBuilder moderationContextBuilder;

    /**
     * Trả về danh sách các lỗi NEED_FIX của khóa học kèm contentItemId, anchorType, anchorId, sectionCode
     * để giảng viên bấm điều hướng thẳng tới đúng bài học / từ vựng / câu hỏi / đoạn văn cần sửa.
     */
    @Transactional(readOnly = true)
    public List<ModerationIssueDetailDto> getCourseRejectionIssues(String courseId, String userId) {
        Course course = courseRepository.findById(courseId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy khóa học"));

        if (!courseAccessService.canManageOrModerate(userId, course)) {
            throw new SecurityException("Bạn không có quyền xem thông tin kiểm duyệt của khóa học này");
        }

        ModerationRun run = moderationRunRepository.findFirstByCourseIdOrderBySubmittedAtDesc(courseId).orElse(null);
        if (run == null) {
            return Collections.emptyList();
        }

        List<ModerationIssue> issues = moderationIssueRepository.findByRunId(run.getId());
        if (issues.isEmpty()) {
            return Collections.emptyList();
        }

        List<ModerationIssueDecision> decisions = moderationIssueDecisionRepository.findByCourseId(courseId);
        Map<String, ModerationIssueDecision> decisionMap = new HashMap<>();
        for (ModerationIssueDecision d : decisions) {
            decisionMap.put(d.getIssueKey(), d);
        }

        ModerationContext modCtx = moderationContextBuilder != null ? moderationContextBuilder.buildContext(course) : null;
        ModerationTargetResolver resolver = ModerationTargetResolver.from(course, modCtx);

        List<ModerationIssueDetailDto> result = new ArrayList<>();
        for (ModerationIssue mi : issues) {
            ModerationIssueDecision dec = decisionMap.get(mi.getIssueKey());
            if (dec == null || !"NEED_FIX".equalsIgnoreCase(dec.getDecision())) {
                continue;
            }

            ResolvedIssueTarget resolved = resolver.resolve(mi);
            String jumpTo = resolver.buildTeacherJumpTo(mi.getRuleId(), resolved);
            ModerationIssueDetailDto dto = ModerationIssueDetailDto.from(
                    mi,
                    ModerationDecisionDto.from(dec),
                    jumpTo,
                    resolved.contentItemId(),
                    resolved.anchorType(),
                    resolved.anchorId(),
                    resolved.targetTitle(),
                    resolved.sectionCode(),
                    resolved.anchorLabel()
            );

            // Bảo mật: không lộ tên khóa học nguồn của DUP-02 cho giảng viên
            if ("DUP-02".equalsIgnoreCase(mi.getRuleId())) {
                dto.setMessage(DUP02_MASKED_MSG);
                dto.setEvidence(null);
            }
            result.add(dto);
        }

        return result;
    }
}