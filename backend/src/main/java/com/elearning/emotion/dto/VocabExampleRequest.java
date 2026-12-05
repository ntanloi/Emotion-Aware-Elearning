package com.elearning.emotion.dto;

import com.elearning.emotion.util.ValidationPatterns;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record VocabExampleRequest(
        @NotBlank(message = "Câu ví dụ tiếng Anh không được để trống")
        @Size(max = 500, message = "Câu ví dụ tiếng Anh tối đa 500 ký tự")
        @Pattern(regexp = ValidationPatterns.EN_SENTENCE, message = "Câu tiếng Anh chứa ký tự không hợp lệ")
        String sentenceEn,
        @NotBlank(message = "Câu dịch tiếng Việt không được để trống")
        @Size(max = 500, message = "Câu dịch tiếng Việt tối đa 500 ký tự")
        String sentenceVi,
        String audioMediaId
) {
    public VocabExampleRequest {
        if (sentenceEn != null) sentenceEn = sentenceEn.trim();
        if (sentenceVi != null) sentenceVi = sentenceVi.trim();
    }
}
