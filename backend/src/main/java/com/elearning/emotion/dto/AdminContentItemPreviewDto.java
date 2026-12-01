package com.elearning.emotion.dto;

import java.util.List;

public record AdminContentItemPreviewDto(
        String id,
        String courseId,
        String sectionCode,
        String groupId,
        String groupTitle,
        String type,
        String title,
        Integer orderIndex,
        Integer timeLimitMinutes,
        String videoUrl,
        String bodyHtml,
        List<PassageDto> passages,
        List<QuestionDto> questions,
        List<VocabWordDto> vocabWords
) {
    public AdminContentItemPreviewDto(
            String id,
            String courseId,
            String sectionCode,
            String groupId,
            String groupTitle,
            String type,
            String title,
            Integer orderIndex,
            Integer timeLimitMinutes,
            String videoUrl,
            String bodyHtml,
            List<PassageDto> passages,
            List<QuestionDto> questions
    ) {
        this(id, courseId, sectionCode, groupId, groupTitle, type, title,
                orderIndex, timeLimitMinutes, videoUrl, bodyHtml, passages, questions, List.of());
    }
}
