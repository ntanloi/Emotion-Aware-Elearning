package com.elearning.emotion.dto;

import jakarta.validation.constraints.NotBlank;

/** Request thêm một phần học TOEIC chuẩn (VOCAB, GRAMMAR, PART1..PART7, DICTATION) vào khoá học */
public record CourseSectionAddRequest(
        @NotBlank String sectionCode
) {}
