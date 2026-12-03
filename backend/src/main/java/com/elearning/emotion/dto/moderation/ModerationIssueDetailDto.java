package com.elearning.emotion.dto.moderation;

import com.elearning.emotion.entity.ModerationIssue;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ModerationIssueDetailDto {
    private String id;
    private String issueKey;
    private String ruleId;
    private String category;
    private String severity;
    private String source;
    private String targetType;
    private String targetId;
    private String message;
    private String suggestion;
    private String evidence;
    private Float confidence;
    private String jumpTo;
    private String contentItemId;
    private String anchorType;
    private String anchorId;
    private String targetTitle;
    private String sectionCode;
    private String anchorLabel;

    // Quyết định hiện tại của Admin nếu đã có
    private ModerationDecisionDto decision;

    public static ModerationIssueDetailDto from(ModerationIssue issue, ModerationDecisionDto decision, String jumpTo) {
        return from(issue, decision, jumpTo, null, null, null, null, null, null);
    }

    public static ModerationIssueDetailDto from(
            ModerationIssue issue,
            ModerationDecisionDto decision,
            String jumpTo,
            String contentItemId,
            String anchorType,
            String anchorId,
            String targetTitle) {
        return from(issue, decision, jumpTo, contentItemId, anchorType, anchorId, targetTitle, null, null);
    }

    public static ModerationIssueDetailDto from(
            ModerationIssue issue,
            ModerationDecisionDto decision,
            String jumpTo,
            String contentItemId,
            String anchorType,
            String anchorId,
            String targetTitle,
            String sectionCode) {
        return from(issue, decision, jumpTo, contentItemId, anchorType, anchorId, targetTitle, sectionCode, null);
    }

    public static ModerationIssueDetailDto from(
            ModerationIssue issue,
            ModerationDecisionDto decision,
            String jumpTo,
            String contentItemId,
            String anchorType,
            String anchorId,
            String targetTitle,
            String sectionCode,
            String anchorLabel) {
        return ModerationIssueDetailDto.builder()
                .id(issue.getId())
                .issueKey(issue.getIssueKey())
                .ruleId(issue.getRuleId())
                .category(issue.getCategory())
                .severity(issue.getSeverity())
                .source(issue.getSource())
                .targetType(issue.getTargetType())
                .targetId(issue.getTargetId())
                .message(issue.getMessage())
                .suggestion(issue.getSuggestion())
                .evidence(issue.getEvidence())
                .confidence(issue.getConfidence())
                .jumpTo(jumpTo)
                .contentItemId(contentItemId)
                .anchorType(anchorType)
                .anchorId(anchorId)
                .targetTitle(targetTitle)
                .sectionCode(sectionCode)
                .anchorLabel(anchorLabel)
                .decision(decision)
                .build();
    }
}
