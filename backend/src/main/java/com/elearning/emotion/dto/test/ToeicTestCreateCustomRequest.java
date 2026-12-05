package com.elearning.emotion.dto.test;

import com.elearning.emotion.util.ValidationPatterns;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;

public record ToeicTestCreateCustomRequest(
        @NotBlank(message = "Tiêu đề đề thi không được để trống")
        @Size(min = 3, max = 150, message = "Tiêu đề từ 3 đến 150 ký tự")
        @Pattern(regexp = ValidationPatterns.HAS_LETTER_OR_DIGIT, message = "Tiêu đề phải chứa ít nhất một chữ cái hoặc chữ số")
        String title,

        String description,

        @Min(value = 1, message = "Thời gian Nghe tối thiểu 1 phút")
        @Max(value = 180, message = "Thời gian Nghe tối đa 180 phút")
        Integer listeningMinutes,

        @Min(value = 1, message = "Thời gian Đọc tối thiểu 1 phút")
        @Max(value = 180, message = "Thời gian Đọc tối đa 180 phút")
        Integer readingMinutes,

        @NotEmpty(message = "Vui lòng chọn ít nhất một phần thi (Part)")
        List<Integer> selectedParts
) {
    public ToeicTestCreateCustomRequest {
        if (title != null) title = title.trim();
    }
}
