package com.elearning.emotion.dto.moderation;

public record VerifyLessonTicketRequest(
        boolean valid,
        String comment
) {}
