package com.elearning.emotion.service;

import com.elearning.emotion.dto.moderation.ItemAuditResultDto;
import com.elearning.emotion.dto.moderation.ModerationIssueDetailDto;
import com.elearning.emotion.entity.ContentItem;
import com.elearning.emotion.entity.Course;
import com.elearning.emotion.moderation.engine.ModerationContextBuilder;
import com.elearning.emotion.moderation.engine.ModerationTargetResolver;
import com.elearning.emotion.moderation.engine.ModerationTargetResolver.ResolvedIssueTarget;
import com.elearning.emotion.moderation.engine.RuleRegistry;
import com.elearning.emotion.moderation.model.ModerationContext;
import com.elearning.emotion.moderation.model.RuleIssue;
import com.elearning.emotion.moderation.model.Severity;
import com.elearning.emotion.moderation.rule.ModerationRule;
import com.elearning.emotion.repository.ContentItemRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Service
@RequiredArgsConstructor
@Slf4j
public class TeacherItemAuditService {

    private final ContentItemRepository contentItemRepository;
    private final ModerationContextBuilder contextBuilder;
    private final RuleRegistry ruleRegistry;
    private final CourseAccessService courseAccessService;

    @Transactional(readOnly = true)
    public ItemAuditResultDto auditItem(String teacherId, String itemId, String ruleId) {
        ContentItem item = contentItemRepository.findById(itemId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy hoạt động bài học"));
        Course course = item.getCourse();
        courseAccessService.validateCanView(teacherId, course);

        ModerationContext ctx = contextBuilder.buildContext(course);

        Collection<ModerationRule> rulesToRun;
        if (ruleId != null && !ruleId.isBlank()) {
            ModerationRule r = ruleRegistry.getRule(ruleId.trim().toUpperCase());
            if (r != null) {
                rulesToRun = Collections.singletonList(r);
            } else {
                rulesToRun = ruleRegistry.getAllRules();
            }
        } else {
            rulesToRun = ruleRegistry.getAllRules();
        }

        List<RuleIssue> matchedIssues = new ArrayList<>();
        ModerationTargetResolver resolver = ModerationTargetResolver.from(course, ctx);

        for (ModerationRule r : rulesToRun) {
            try {
                List<RuleIssue> evalIssues = r.evaluate(ctx);
                if (evalIssues == null) continue;
                for (RuleIssue ri : evalIssues) {
                    if (ri.getSeverity() == Severity.INFO) {
                        continue;
                    }
                    if (resolver.belongsToContentItem(ri, itemId)) {
                        matchedIssues.add(ri);
                    }
                }
            } catch (Exception ex) {
                log.error("Lỗi khi kiểm tra luật {} trên hoạt động {}: {}", r.id(), itemId, ex.getMessage());
            }
        }

        boolean fixed = matchedIssues.isEmpty();
        String message;
        if (fixed) {
            if (ruleId != null && !ruleId.isBlank()) {
                message = String.format("Tuyệt vời! Lỗi [%s] đã được khắc phục hoàn toàn.", ruleId.trim().toUpperCase());
            } else {
                message = "Hoạt động đã đáp ứng đầy đủ tiêu chuẩn kiểm duyệt chất lượng.";
            }
        } else {
            RuleIssue first = matchedIssues.get(0);
            message = "DUP-02".equalsIgnoreCase(first.getRuleId())
                    ? "Phát hiện câu hỏi hoặc đoạn văn có độ tương đồng cao với nội dung đã có trên hệ thống. Vui lòng kiểm tra và biên soạn lại."
                    : first.getMessage();
        }

        List<ModerationIssueDetailDto> issueDtos = matchedIssues.stream()
                .map(ri -> {
                    ResolvedIssueTarget resolved = resolver.resolve(ri);
                    String msg = "DUP-02".equalsIgnoreCase(ri.getRuleId())
                            ? "Phát hiện câu hỏi hoặc đoạn văn có độ tương đồng cao với nội dung đã có trên hệ thống. Vui lòng kiểm tra và biên soạn lại."
                            : ri.getMessage();
                    return ModerationIssueDetailDto.builder()
                            .ruleId(ri.getRuleId())
                            .category(ri.getCategory())
                            .severity(ri.getSeverity() != null ? ri.getSeverity().name() : "WARNING")
                            .targetType(ri.getTargetType())
                            .targetId(ri.getTargetId())
                            .message(msg)
                            .suggestion(ri.getSuggestion())
                            .contentItemId(resolved.contentItemId() != null ? resolved.contentItemId() : itemId)
                            .anchorType(resolved.anchorType())
                            .anchorId(resolved.anchorId())
                            .targetTitle(resolved.targetTitle() != null ? resolved.targetTitle() : item.getTitle())
                            .sectionCode(resolved.sectionCode() != null ? resolved.sectionCode() : item.getSectionCode())
                            .anchorLabel(resolved.anchorLabel())
                            .build();
                })
                .toList();

        return ItemAuditResultDto.builder()
                .itemId(itemId)
                .ruleId(ruleId != null ? ruleId.trim().toUpperCase() : null)
                .fixed(fixed)
                .message(message)
                .suggestion(!matchedIssues.isEmpty() ? matchedIssues.get(0).getSuggestion() : null)
                .remainingIssues(issueDtos)
                .build();
    }
}
