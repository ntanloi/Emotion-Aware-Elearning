package com.elearning.emotion.dto;

import com.elearning.emotion.util.ValidationPatterns;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record ContentGroupUpdateRequest(
        @NotBlank(message = "Tên Nhóm hoạt động không được để trống")
        @Size(min = 3, max = 150, message = "Tên Nhóm hoạt động từ 3 đến 150 ký tự")
        @Pattern(regexp = ValidationPatterns.HAS_LETTER_OR_DIGIT, message = "Tên Nhóm hoạt động phải chứa ít nhất một chữ cái hoặc chữ số")
        String title
) {
    public ContentGroupUpdateRequest {
        if (title != null) title = title.trim();
    }
}
