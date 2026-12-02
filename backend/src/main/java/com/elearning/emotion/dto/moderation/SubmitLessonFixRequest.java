package com.elearning.emotion.dto.moderation;

public record SubmitLessonFixRequest(
        String newVideoMediaId,
        String supplementHtml,
        String fixNote,
        boolean acceptTerms
) {}
