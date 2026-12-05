package com.elearning.emotion.dto;

import com.elearning.emotion.util.ValidationPatterns;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Sua 1 hoat dong da tao. Field null = KHONG ghi de (giu nguyen gia tri cu) - cung quy uoc voi
 * CourseUpdateRequest. groupId co the gui rong-string "" de CHUYEN hoat dong ra khoi Nhom hien tai
 * (thanh ungrouped) - xem ContentItemService.update().
 */
public record ContentItemUpdateRequest(
        @Size(min = 3, max = 150, message = "Tiêu đề hoạt động từ 3 đến 150 ký tự")
        @Pattern(regexp = ValidationPatterns.HAS_LETTER_OR_DIGIT, message = "Tiêu đề hoạt động phải chứa ít nhất một chữ cái hoặc chữ số")
        String title,
        @Min(value = 1, message = "Giới hạn thời gian tối thiểu 1 phút")
        @Max(value = 300, message = "Giới hạn thời gian tối đa 300 phút")
        Integer timeLimitMinutes,
        String videoMediaId,
        String bodyHtml,
        String groupId,
        Boolean isPreview,
        Integer previewDurationSeconds
) {
    public ContentItemUpdateRequest {
        if (title != null) title = title.trim();
    }
}
