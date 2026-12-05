package com.elearning.emotion.controller;

import com.elearning.emotion.dto.MediaAssetDto;
import com.elearning.emotion.entity.MediaAsset;
import com.elearning.emotion.entity.User;
import com.elearning.emotion.repository.MediaAssetRepository;
import com.elearning.emotion.repository.UserRepository;
import com.elearning.emotion.service.storage.FileStorageService;
import com.elearning.emotion.util.ValidationPatterns;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

/**
 * Endpoint upload dung chung cho MOI form o phia giang vien (anh tu vung, audio cau hoi,
 * video bai giang...). Lam truoc tien vi cac controller khac (VocabWord, Question, ContentItem)
 * deu chi nhan media_id da co san tu day, khong tu xu ly file.
 *
 * FE goi truoc POST /api/media (multipart) -> nhan ve MediaAssetDto.id -> dung id do gan vao
 * cac form khac (VD: tao VocabWord voi audioMediaId = id vua upload).
 */
@RestController
@RequestMapping("/api/media")
@RequiredArgsConstructor
public class MediaController {

    private final FileStorageService fileStorageService;
    private final MediaAssetRepository mediaAssetRepository;
    private final UserRepository userRepository;

    @PostMapping(consumes = "multipart/form-data")
    public MediaAssetDto upload(
            @AuthenticationPrincipal String userId,
            @RequestParam("file") MultipartFile file,
            @RequestParam("type") FileStorageService.MediaCategory type
    ) {
        User uploader = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("Khong tim thay nguoi dung"));

        FileStorageService.StoredFile stored = fileStorageService.store(file, type);

        MediaAsset asset = MediaAsset.builder()
                .uploader(uploader)
                .type(type.name())
                .url(stored.url())
                .fileName(stored.fileName())
                .publicId(stored.publicId())
                .durationSec(stored.durationSec())
                .build();

        return MediaAssetDto.from(mediaAssetRepository.save(asset));
    }

    public record MediaLinkRequest(
            @NotBlank(message = "Đường dẫn (URL) không được để trống")
            @Size(max = 2000, message = "Đường dẫn tối đa 2000 ký tự")
            @Pattern(regexp = ValidationPatterns.HTTP_URL, message = "Đường dẫn phải bắt đầu bằng http:// hoặc https://")
            String url,
            String fileName,
            FileStorageService.MediaCategory type
    ) {
        public MediaLinkRequest {
            if (url != null) url = url.trim();
        }
    }

    @PostMapping("/link")
    public MediaAssetDto createFromLink(
            @AuthenticationPrincipal String userId,
            @Valid @RequestBody MediaLinkRequest req
    ) {
        String cleanUrl = req.url().trim();
        FileStorageService.MediaCategory category = req.type() != null
                ? req.type()
                : FileStorageService.MediaCategory.VIDEO;
        if (category == FileStorageService.MediaCategory.VIDEO && !ValidationPatterns.isSupportedVideoUrl(cleanUrl)) {
            throw new IllegalArgumentException(
                    "Link video chưa được hỗ trợ. Chỉ hỗ trợ link YouTube, Google Drive (dạng .../file/d/...) hoặc file .mp4/.webm/.ogg/.m4v");
        }

        User uploader = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("Khong tim thay nguoi dung"));

        String name = (req.fileName() != null && !req.fileName().isBlank())
                ? req.fileName().trim()
                : (category == FileStorageService.MediaCategory.VIDEO ? "Video liên kết" : "Liên kết ngoài");

        MediaAsset asset = MediaAsset.builder()
                .uploader(uploader)
                .type(category.name())
                .url(cleanUrl)
                .fileName(name)
                .publicId(null)
                .durationSec(null)
                .build();

        return MediaAssetDto.from(mediaAssetRepository.save(asset));
    }
}
