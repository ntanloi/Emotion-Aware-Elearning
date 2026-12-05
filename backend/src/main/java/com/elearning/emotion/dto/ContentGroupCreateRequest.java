package com.elearning.emotion.dto;

import com.elearning.emotion.util.ValidationPatterns;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** FR-TCH: tạo 1 Nhóm hoạt động (vd "Danh từ") trực tiếp trong 1 mục sidebar (course + sectionCode) */
public record ContentGroupCreateRequest(
        @NotBlank String courseId,
        @NotBlank String sectionCode,
        @NotBlank(message = "Tên Nhóm hoạt động không được để trống")
        @Size(min = 3, max = 150, message = "Tên Nhóm hoạt động từ 3 đến 150 ký tự")
        @Pattern(regexp = ValidationPatterns.HAS_LETTER_OR_DIGIT, message = "Tên Nhóm hoạt động phải chứa ít nhất một chữ cái hoặc chữ số")
        String title
) {
    public ContentGroupCreateRequest {
        if (title != null) title = title.trim();
    }
}
