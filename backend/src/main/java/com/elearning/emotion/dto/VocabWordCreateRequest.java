package com.elearning.emotion.dto;

import com.elearning.emotion.moderation.rule.voc.Voc02_PartOfSpeechRule;
import com.elearning.emotion.util.ValidationPatterns;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;

public record VocabWordCreateRequest(
        @NotBlank(message = "Từ vựng không được để trống")
        @Size(max = 40, message = "Từ vựng tối đa 40 ký tự")
        @Pattern(regexp = ValidationPatterns.VOCAB_WORD, message = "Từ vựng chỉ gồm chữ cái tiếng Anh, khoảng trắng, gạch nối, dấu nháy đơn và dấu chấm")
        String word,
        String ipa,
        @NotBlank(message = "Từ loại không được để trống")
        @Size(max = 30, message = "Từ loại tối đa 30 ký tự")
        String partOfSpeech,
        @NotBlank(message = "Nghĩa tiếng Việt không được để trống")
        @Size(max = 500, message = "Nghĩa tiếng Việt tối đa 500 ký tự")
        String meaningVi,
        String imageMediaId,
        String audioUkMediaId,
        String audioUsMediaId,
        @NotEmpty(message = "Từ vựng phải có ít nhất 1 câu ví dụ")
        @Valid List<VocabExampleRequest> examples
) {
    public VocabWordCreateRequest {
        if (word != null) word = word.trim();
        if (partOfSpeech != null) partOfSpeech = Voc02_PartOfSpeechRule.normalizePartOfSpeech(partOfSpeech);
        if (meaningVi != null) meaningVi = meaningVi.trim();
    }
}
