package com.elearning.emotion.dto;

import com.elearning.emotion.util.ValidationPatterns;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CourseCustomSectionRequest(
        @NotBlank(message = "Tên mục không được để trống")
        @Size(min = 3, max = 100, message = "Tên mục từ 3 đến 100 ký tự")
        @Pattern(regexp = ValidationPatterns.HAS_LETTER_OR_DIGIT, message = "Tên mục phải chứa ít nhất một chữ cái hoặc chữ số")
        String title,
        @Size(max = 10) String icon   // null => dùng "📌"
) {
    public CourseCustomSectionRequest {
        if (title != null) title = title.trim();
    }
}
