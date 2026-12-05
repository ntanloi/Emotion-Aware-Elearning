package com.elearning.emotion.service;

import com.elearning.emotion.dto.VocabExampleDto;
import com.elearning.emotion.dto.VocabWordCreateRequest;
import com.elearning.emotion.dto.VocabWordDto;
import com.elearning.emotion.dto.VocabWordUpdateRequest;
import com.elearning.emotion.entity.MediaAsset;
import com.elearning.emotion.entity.VocabExample;
import com.elearning.emotion.entity.VocabWord;
import com.elearning.emotion.moderation.rule.voc.Voc02_PartOfSpeechRule;
import com.elearning.emotion.repository.MediaAssetRepository;
import com.elearning.emotion.repository.VocabExampleRepository;
import com.elearning.emotion.repository.VocabSetItemRepository;
import com.elearning.emotion.repository.VocabWordRepository;
import com.elearning.emotion.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class VocabWordService {

    private final VocabWordRepository vocabWordRepository;
    private final VocabExampleRepository vocabExampleRepository;
    private final VocabSetItemRepository vocabSetItemRepository;
    private final MediaAssetRepository mediaAssetRepository;
    private final UserRepository userRepository;

    @Transactional
    public VocabWord create(String teacherId, VocabWordCreateRequest req) {
        var teacher = userRepository.findById(teacherId)
                .orElseThrow(() -> new IllegalArgumentException("Khong tim thay giang vien"));

        boolean hasUk = req.audioUkMediaId() != null && !req.audioUkMediaId().isBlank();
        boolean hasUs = req.audioUsMediaId() != null && !req.audioUsMediaId().isBlank();
        if (!hasUk && !hasUs) {
            throw new IllegalArgumentException("Từ vựng phải có ít nhất 1 file audio phát âm (UK hoặc US)");
        }
        if (req.examples() == null || req.examples().isEmpty()) {
            throw new IllegalArgumentException("Từ vựng phải có ít nhất 1 câu ví dụ");
        }

        String normalizedPos = Voc02_PartOfSpeechRule.normalizePartOfSpeech(req.partOfSpeech());
        if (!Voc02_PartOfSpeechRule.isValidPartOfSpeech(normalizedPos)) {
            throw new IllegalArgumentException(
                    "Từ loại không hợp lệ theo quy định VOC-02. Chọn: n, v, adj, adv, prep, conj, pron, det, interj, phr");
        }

        VocabWord word = VocabWord.builder()
                .teacher(teacher)
                .word(req.word().trim())
                .ipa(req.ipa())
                .partOfSpeech(normalizedPos)
                .meaningVi(req.meaningVi().trim())
                .image(resolveMedia(req.imageMediaId()))
                .audioUk(resolveMedia(req.audioUkMediaId()))
                .audioUs(resolveMedia(req.audioUsMediaId()))
                .build();
        word = vocabWordRepository.save(word);

        for (var ex : req.examples()) {
            vocabExampleRepository.save(VocabExample.builder()
                    .word(word)
                    .sentenceEn(ex.sentenceEn().trim())
                    .sentenceVi(ex.sentenceVi().trim())
                    .audio(resolveMedia(ex.audioMediaId()))
                    .build());
        }
        return word;
    }

    public void delete(String teacherId, String wordId) {
        VocabWord word = getOwnedOrThrow(teacherId, wordId);
        // Chan xoa neu tu con dang duoc dung trong it nhat 1 Bo tu vung - tranh loi 500 do
        // rang buoc khoa ngoai vocab_set_items.word_id (BE khong set ON DELETE CASCADE cho bang nay)
        if (vocabSetItemRepository.existsByWordId(wordId)) {
            throw new IllegalStateException(
                    "Từ này đang được dùng trong ít nhất 1 Bộ từ vựng — hãy gỡ khỏi các Bộ đó trước khi xoá khỏi thư viện");
        }
        vocabWordRepository.delete(word);
    }

    /** Field null = giu nguyen. examples gui len se ghi de toan bo vi du cu (bat buoc >= 1 vi du). */
    @Transactional
    public VocabWord update(String teacherId, String wordId, VocabWordUpdateRequest req) {
        VocabWord word = getOwnedOrThrow(teacherId, wordId);
        if (req.examples() != null && req.examples().isEmpty()) {
            throw new IllegalArgumentException("Từ vựng phải có ít nhất 1 câu ví dụ");
        }
        if (req.word() != null) word.setWord(req.word().trim());
        if (req.ipa() != null) word.setIpa(req.ipa());
        if (req.partOfSpeech() != null) {
            String normalizedPos = Voc02_PartOfSpeechRule.normalizePartOfSpeech(req.partOfSpeech());
            if (!Voc02_PartOfSpeechRule.isValidPartOfSpeech(normalizedPos)) {
                throw new IllegalArgumentException(
                        "Từ loại không hợp lệ theo quy định VOC-02. Chọn: n, v, adj, adv, prep, conj, pron, det, interj, phr");
            }
            word.setPartOfSpeech(normalizedPos);
        }
        if (req.meaningVi() != null) word.setMeaningVi(req.meaningVi().trim());
        if (req.imageMediaId() != null) word.setImage(resolveMedia(req.imageMediaId()));
        if (req.audioUkMediaId() != null) word.setAudioUk(resolveMedia(req.audioUkMediaId()));
        if (req.audioUsMediaId() != null) word.setAudioUs(resolveMedia(req.audioUsMediaId()));
        if (word.getAudioUk() == null && word.getAudioUs() == null) {
            throw new IllegalArgumentException("Từ vựng phải có ít nhất 1 file audio phát âm (UK hoặc US)");
        }
        word = vocabWordRepository.save(word);

        if (req.examples() != null) {
            vocabExampleRepository.deleteAll(vocabExampleRepository.findByWordId(wordId));
            for (var ex : req.examples()) {
                vocabExampleRepository.save(VocabExample.builder()
                        .word(word)
                        .sentenceEn(ex.sentenceEn().trim())
                        .sentenceVi(ex.sentenceVi().trim())
                        .audio(resolveMedia(ex.audioMediaId()))
                        .build());
            }
        }
        return word;
    }

    public VocabWord getOwnedOrThrow(String teacherId, String wordId) {
        VocabWord word = vocabWordRepository.findById(wordId)
                .orElseThrow(() -> new IllegalArgumentException("Khong tim thay tu vung"));
        if (!word.getTeacher().getId().equals(teacherId)) {
            throw new SecurityException("Ban khong co quyen chinh sua tu vung nay");
        }
        return word;
    }

    public VocabWordDto toDto(VocabWord word) {
        List<VocabExampleDto> examples = vocabExampleRepository.findByWordId(word.getId())
                .stream().map(VocabExampleDto::from).toList();
        return VocabWordDto.from(word, examples);
    }

    /** Lấy danh sách từ của 1 Bo tu vung tối ưu bằng JOIN FETCH, không bị N+1 queries */
    @Transactional(readOnly = true)
    public List<VocabWordDto> getWordsByContentItemId(String contentItemId) {
        List<com.elearning.emotion.entity.VocabSetItem> items = vocabSetItemRepository.findByContentItemIdWithMedia(contentItemId);
        if (items.isEmpty()) return List.of();

        List<String> wordIds = items.stream().map(it -> it.getWord().getId()).toList();
        List<VocabExample> allExamples = vocabExampleRepository.findByWordIdInWithAudio(wordIds);
        java.util.Map<String, List<VocabExampleDto>> exampleMap = allExamples.stream()
                .collect(java.util.stream.Collectors.groupingBy(
                        ex -> ex.getWord().getId(),
                        java.util.stream.Collectors.mapping(VocabExampleDto::from, java.util.stream.Collectors.toList())
                ));

        return items.stream()
                .map(it -> VocabWordDto.from(it.getWord(), exampleMap.getOrDefault(it.getWord().getId(), List.of())))
                .toList();
    }

    private MediaAsset resolveMedia(String mediaId) {
        if (mediaId == null) return null;
        return mediaAssetRepository.findById(mediaId)
                .orElseThrow(() -> new IllegalArgumentException("Khong tim thay media: " + mediaId));
    }
}
