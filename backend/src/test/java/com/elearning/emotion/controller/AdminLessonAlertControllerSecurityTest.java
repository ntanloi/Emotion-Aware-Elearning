package com.elearning.emotion.controller;

import com.elearning.emotion.repository.TeacherWalletEntryRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.data.jpa.repository.Query;
import org.springframework.security.access.prepost.PreAuthorize;

import java.lang.reflect.Method;

import static org.junit.jupiter.api.Assertions.*;

class AdminLessonAlertControllerSecurityTest {

    @Test
    @DisplayName("AdminLessonAlertController chỉ cho phép role MODERATOR")
    void adminLessonAlertControllerRestrictsToModerator() {
        PreAuthorize preAuthorize = AdminLessonAlertController.class.getAnnotation(PreAuthorize.class);
        assertNotNull(preAuthorize, "AdminLessonAlertController phải có @PreAuthorize ở class level");
        assertTrue(preAuthorize.value().contains("MODERATOR"));
        assertFalse(preAuthorize.value().contains("ADMIN"));
        assertFalse(preAuthorize.value().contains("TEACHER"));
        assertFalse(preAuthorize.value().contains("STUDENT"));
    }

    @Test
    @DisplayName("TeacherAlertController chỉ cho phép role TEACHER")
    void teacherAlertControllerRestrictsToTeacher() {
        PreAuthorize preAuthorize = TeacherAlertController.class.getAnnotation(PreAuthorize.class);
        assertNotNull(preAuthorize, "TeacherAlertController phải có @PreAuthorize ở class level");
        assertTrue(preAuthorize.value().contains("TEACHER"));
        assertFalse(preAuthorize.value().contains("STUDENT"));
    }

    @Test
    @DisplayName("TeacherWalletEntryRepository.sumEarnedByTeacherId phải bao gồm PENALTY để tránh lệch sổ cái (wallet drift)")
    void walletEarnedQueryIncludesPenalty() throws NoSuchMethodException {
        Method method = TeacherWalletEntryRepository.class.getMethod("sumEarnedByTeacherId", String.class);
        Query query = method.getAnnotation(Query.class);
        assertNotNull(query, "sumEarnedByTeacherId phải khai báo @Query");
        assertTrue(query.value().contains("PENALTY"),
                "sumEarnedByTeacherId phải cộng/trừ loại PENALTY cùng với SALE, REWARD_RELEASE, REFUND để không lệch drift");
    }
}
