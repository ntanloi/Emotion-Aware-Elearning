package com.elearning.emotion.dto;

import com.elearning.emotion.util.ValidationPatterns;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;

/** Cac field null se KHONG bi ghi de - xem CourseService.update() */
public record CourseUpdateRequest(
        @Size(min = 3, max = 150, message = "Tên khóa học từ 3 đến 150 ký tự")
        @Pattern(regexp = ValidationPatterns.HAS_LETTER_OR_DIGIT, message = "Tên khóa học phải chứa ít nhất một chữ cái hoặc chữ số")
        String title,
        String description,
        String level,
        String profile,
        @Min(value = 1, message = "Thời lượng tối thiểu 1 giờ")
        @Max(value = 9999, message = "Thời lượng tối đa 9999 giờ")
        Integer durationHours,
        @PositiveOrZero(message = "Giá bán không được âm")
        @Digits(integer = 10, fraction = 2, message = "Giá bán tối đa 10 chữ số phần nguyên")
        BigDecimal price,
        @PositiveOrZero(message = "Giá gốc không được âm")
        @Digits(integer = 10, fraction = 2, message = "Giá gốc tối đa 10 chữ số phần nguyên")
        BigDecimal originalPrice,
        @Min(value = 6, message = "Thời hạn khóa học tối thiểu 6 tháng")
        @Max(value = 120, message = "Thời hạn khóa học tối đa 120 tháng")
        Integer accessMonths,
        String coverMediaId
) {
    public CourseUpdateRequest {
        if (title != null) title = title.trim();
    }
}
