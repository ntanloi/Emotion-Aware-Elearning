package com.elearning.emotion.moderation.client;

import com.elearning.emotion.entity.ContentAnalysisCache;
import com.elearning.emotion.entity.ContentAnalysisCacheId;
import com.elearning.emotion.repository.ContentAnalysisCacheRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.Optional;

@Service
@RequiredArgsConstructor
@Slf4j
public class LlmCacheService {

    private final ContentAnalysisCacheRepository cacheRepository;

    @Transactional(readOnly = true)
    public Optional<String> getCachedResult(String contentHash, String ruleId, String promptVersion, String model) {
        if (contentHash == null || ruleId == null) return Optional.empty();
        ContentAnalysisCacheId id = buildId(contentHash, ruleId, promptVersion, model);
        return cacheRepository.findById(id).map(ContentAnalysisCache::getResult);
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void saveCache(String contentHash, String ruleId, String promptVersion, String model, String jsonResult) {
        if (contentHash == null || ruleId == null || jsonResult == null) return;
        try {
            ContentAnalysisCacheId id = buildId(contentHash, ruleId, promptVersion, model);
            ContentAnalysisCache entity = ContentAnalysisCache.builder()
                    .id(id)
                    .result(jsonResult)
                    .build();
            cacheRepository.save(entity);
        } catch (Exception ex) {
            log.warn("Không thể lưu cache phân tích nội dung LLM: {}", ex.getMessage());
        }
    }

    private static ContentAnalysisCacheId buildId(String contentHash, String ruleId, String promptVersion, String model) {
        return new ContentAnalysisCacheId(
                normalizeHash64(contentHash),
                truncate(ruleId, 20),
                truncate(promptVersion != null ? promptVersion : "v1", 20),
                truncate(model != null ? model : "default", 60)
        );
    }

    private static String normalizeHash64(String raw) {
        if (raw.length() <= 64) {
            return raw;
        }
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(raw.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (Exception e) {
            return raw.substring(0, 64);
        }
    }

    private static String truncate(String s, int maxLen) {
        if (s == null) return null;
        return s.length() <= maxLen ? s : s.substring(0, maxLen);
    }
}
