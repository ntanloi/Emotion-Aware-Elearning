package com.elearning.emotion.dto.moderation;

public record ResolveAppealRequest(
        boolean accepted,
        String decisionNote
) {}
