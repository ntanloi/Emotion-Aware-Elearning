package com.elearning.emotion.dto;

import com.elearning.emotion.util.ValidationPatterns;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;

/**
 * Sua 1 tu vung da tao. Field scalar null = KHONG ghi de (giu nguyen), giong quy uoc o
 * ContentItemUpdateRequest. Rieng `examples`: null = giu nguyen danh sach vi du cu; con neu
 * gui len (ke ca mang rong []) thi GHI DE TOAN BO vi du cu bang danh sach moi - dung y nghia
 * "khong dien vi du nao thi mat sau Flashcard se khong co phan vi du".
 */
public record VocabWordUpdateRequest(
        @Size(min = 1, max = 40, message = "Từ vựng từ 1 đến 40 ký tự")
        @Pattern(regexp = ValidationPatterns.VOCAB_WORD, message = "Từ vựng chỉ gồm chữ cái tiếng Anh, khoảng trắng, gạch nối, dấu nháy đơn và dấu chấm")
        String word,
        String ipa,
        @Size(max = 30, message = "Từ loại tối đa 30 ký tự")
        String partOfSpeech,
        @Size(min = 1, max = 500, message = "Nghĩa tiếng Việt từ 1 đến 500 ký tự")
        String meaningVi,
        String imageMediaId,
        String audioUkMediaId,
        String audioUsMediaId,
        @Valid List<VocabExampleRequest> examples
) {
    public VocabWordUpdateRequest {
        if (word != null) word = word.trim();
        if (partOfSpeech != null) partOfSpeech = partOfSpeech.trim();
        if (meaningVi != null) meaningVi = meaningVi.trim();
    }
}
