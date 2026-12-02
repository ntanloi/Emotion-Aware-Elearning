package com.elearning.emotion.controller;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.prepost.PreAuthorize;

import static org.junit.jupiter.api.Assertions.*;

class ChatControllerSecurityTest {

    @Test
    @DisplayName("ChatController chỉ cho phép STUDENT và TEACHER gọi API chatbot (chặn ADMIN và MODERATOR)")
    void chatControllerAllowsOnlyStudentAndTeacher() {
        PreAuthorize preAuthorize = ChatController.class.getAnnotation(PreAuthorize.class);
        assertNotNull(preAuthorize, "ChatController phải có @PreAuthorize ở class level");

        String expr = preAuthorize.value();
        assertTrue(expr.contains("STUDENT"), "ChatController phải cho phép role STUDENT");
        assertTrue(expr.contains("TEACHER"), "ChatController phải cho phép role TEACHER");
        assertFalse(expr.contains("ADMIN"), "ChatController không được mở cho role ADMIN");
        assertFalse(expr.contains("MODERATOR"), "ChatController không được mở cho role MODERATOR");
    }
}
