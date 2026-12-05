package com.elearning.emotion.dto;

import com.elearning.emotion.util.ValidationPatterns;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record ContentItemCreateRequest(
        @NotBlank String courseId,
        @NotBlank String sectionCode,
        String groupId,        // null = hoat dong truc thuoc thang muc sidebar, khong nam trong Nhom nao
        @NotBlank String type, // VIDEO_LECTURE|VOCAB_SET|GRAMMAR_ARTICLE|PRACTICE_TEST|DICTATION_SET
        @NotBlank(message = "Tiêu đề hoạt động không được để trống")
        @Size(min = 3, max = 150, message = "Tiêu đề hoạt động từ 3 đến 150 ký tự")
        @Pattern(regexp = ValidationPatterns.HAS_LETTER_OR_DIGIT, message = "Tiêu đề hoạt động phải chứa ít nhất một chữ cái hoặc chữ số")
        String title,
        @Min(value = 1, message = "Giới hạn thời gian tối thiểu 1 phút")
        @Max(value = 300, message = "Giới hạn thời gian tối đa 300 phút")
        Integer timeLimitMinutes,
        String videoMediaId,   // bat buoc neu type=VIDEO_LECTURE
        String bodyHtml        // dung neu type=GRAMMAR_ARTICLE
) {
    public ContentItemCreateRequest {
        if (title != null) title = title.trim();
    }
}
