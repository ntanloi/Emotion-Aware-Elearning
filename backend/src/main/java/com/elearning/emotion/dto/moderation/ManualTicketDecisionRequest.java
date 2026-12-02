package com.elearning.emotion.dto.moderation;

public record ManualTicketDecisionRequest(
        boolean approved,
        String comment
) {}
