package com.elearning.emotion.moderation.client;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestTemplate;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;

@Component
@Slf4j
public class HttpLanguageToolClient implements LanguageToolClient {

    private static final String CACHE_RULE_ID = "LANGUAGETOOL";
    private static final String CACHE_PROMPT_VERSION = "v2";
    private static final long PUBLIC_API_DEFAULT_PACE_MS = 3200L;
    private static final int PUBLIC_API_MAX_TEXT_CHARS = 19_500;
    private static final long DEFAULT_COOLDOWN_MS = 60_000L;
    private static final TypeReference<List<LanguageToolMatchDto>> MATCH_LIST_TYPE =
            new TypeReference<>() {};

    private final String url;
    private final boolean enabled;
    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;
    private final LlmCacheService llmCacheService;
    private final boolean publicApiMode;
    private final long minIntervalMs;
    private final long cooldownMs;

    private final Map<String, List<LanguageToolMatchDto>> cache = new ConcurrentHashMap<>();
    private final Object paceLock = new Object();
    private final AtomicLong lastCallStartedMs = new AtomicLong(0L);

    private volatile long unavailableUntilMs = 0L;

    @Autowired
    public HttpLanguageToolClient(
            @Value("${app.moderation.languagetool.url:http://localhost:8010/v2/check}") String url,
            @Value("${app.moderation.languagetool.enabled:true}") boolean enabled,
            @Value("${app.moderation.languagetool.timeout-ms:10000}") int timeoutMs,
            @Value("${app.moderation.languagetool.min-interval-ms:-1}") long minIntervalMs,
            @Value("${app.moderation.languagetool.cooldown-ms:60000}") long cooldownMs,
            ObjectMapper objectMapper,
            @Autowired(required = false) LlmCacheService llmCacheService) {
        this.url = url;
        this.enabled = enabled;
        this.objectMapper = objectMapper;
        this.llmCacheService = llmCacheService;
        this.publicApiMode = isPublicLanguageToolUrl(url);
        this.minIntervalMs = resolveMinIntervalMs(minIntervalMs, this.publicApiMode);
        this.cooldownMs = cooldownMs >= 0L ? cooldownMs : DEFAULT_COOLDOWN_MS;

        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(timeoutMs);
        factory.setReadTimeout(timeoutMs);
        this.restTemplate = new RestTemplate(factory);
    }

    public HttpLanguageToolClient(
            String url,
            boolean enabled,
            int timeoutMs,
            ObjectMapper objectMapper) {
        this(url, enabled, timeoutMs, -1L, DEFAULT_COOLDOWN_MS, objectMapper, null);
    }

    @Override
    public List<LanguageToolMatchDto> checkText(String text, String language) {
        if (!enabled || text == null || text.isBlank()) {
            return Collections.emptyList();
        }

        String lang = normalizeLanguage(language);
        String payloadText = (publicApiMode && text.length() > PUBLIC_API_MAX_TEXT_CHARS)
                ? text.substring(0, PUBLIC_API_MAX_TEXT_CHARS)
                : text;
        String cacheKey = lang + ":" + payloadText.trim();

        // Tầng 1: Trả về ngay từ cache RAM nếu vừa kiểm tra trước đó trong phiên chạy.
        List<LanguageToolMatchDto> memoryHit = cache.get(cacheKey);
        if (memoryHit != null) {
            return memoryHit;
        }

        // Tầng 2: Tra cứu DB cache theo SHA-256 (chỉ gọi API ngoài khi nội dung mới hoặc bị chỉnh sửa).
        String contentHash = sha256Hex(cacheKey);
        if (llmCacheService != null) {
            Optional<String> dbCached = llmCacheService.getCachedResult(
                    contentHash, CACHE_RULE_ID, CACHE_PROMPT_VERSION, lang);
            if (dbCached.isPresent()) {
                List<LanguageToolMatchDto> parsed = deserializeCachedMatches(dbCached.get());
                cache.put(cacheKey, parsed);
                return parsed;
            }
        }

        if (System.currentTimeMillis() < unavailableUntilMs) {
            return Collections.emptyList();
        }

        paceBeforeCall();

        if (System.currentTimeMillis() < unavailableUntilMs) {
            return Collections.emptyList();
        }

        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_FORM_URLENCODED);
            headers.setAccept(Collections.singletonList(MediaType.APPLICATION_JSON));

            MultiValueMap<String, String> body = new LinkedMultiValueMap<>();
            body.add("text", payloadText);
            body.add("language", lang);

            HttpEntity<MultiValueMap<String, String>> request = new HttpEntity<>(body, headers);
            ResponseEntity<String> response = restTemplate.postForEntity(url, request, String.class);

            if (response != null && response.getStatusCode().is2xxSuccessful() && response.getBody() != null) {
                unavailableUntilMs = 0L;
                List<LanguageToolMatchDto> matches = parseMatches(response.getBody());
                cache.put(cacheKey, matches);
                persistToDbCache(contentHash, lang, matches);
                return matches;
            }

            if (response != null && !response.getStatusCode().is2xxSuccessful()) {
                markTemporaryUnavailable("HTTP " + response.getStatusCode().value());
            }
        } catch (Exception ex) {
            markTemporaryUnavailable(ex.getMessage());
        }

        return Collections.emptyList();
    }

    @Override
    public boolean isAvailable() {
        return enabled && System.currentTimeMillis() >= unavailableUntilMs;
    }

    long getMinIntervalMs() {
        return minIntervalMs;
    }

    boolean isPublicApiMode() {
        return publicApiMode;
    }

    private void paceBeforeCall() {
        if (minIntervalMs <= 0L) {
            return;
        }
        synchronized (paceLock) {
            long lastStarted = lastCallStartedMs.get();
            if (lastStarted > 0L) {
                long elapsed = System.currentTimeMillis() - lastStarted;
                if (elapsed < minIntervalMs) {
                    try {
                        Thread.sleep(minIntervalMs - elapsed);
                    } catch (InterruptedException ie) {
                        Thread.currentThread().interrupt();
                    }
                }
            }
            lastCallStartedMs.set(System.currentTimeMillis());
        }
    }

    private void markTemporaryUnavailable(String reason) {
        long now = System.currentTimeMillis();
        boolean wasAvailable = now >= unavailableUntilMs;
        unavailableUntilMs = now + cooldownMs;
        if (wasAvailable) {
            log.warn("Không thể kết nối hoặc quá hạn mức LanguageTool tại {} ({}). Tạm nghỉ {}ms trước khi thử lại.",
                    url, reason, cooldownMs);
        }
    }

    private void persistToDbCache(String contentHash, String lang, List<LanguageToolMatchDto> matches) {
        if (llmCacheService == null) {
            return;
        }
        try {
            String json = objectMapper.writeValueAsString(matches);
            llmCacheService.saveCache(contentHash, CACHE_RULE_ID, CACHE_PROMPT_VERSION, lang, json);
        } catch (Exception e) {
            log.warn("Không thể lưu cache LanguageTool xuống DB: {}", e.getMessage());
        }
    }

    private List<LanguageToolMatchDto> deserializeCachedMatches(String cachedJson) {
        if (cachedJson == null || cachedJson.isBlank()) {
            return Collections.emptyList();
        }
        String trimmed = cachedJson.trim();
        if (trimmed.startsWith("[")) {
            try {
                return objectMapper.readValue(trimmed, MATCH_LIST_TYPE);
            } catch (Exception e) {
                log.warn("Lỗi giải mã cache DTO từ DB cho LanguageTool: {}", e.getMessage());
                return Collections.emptyList();
            }
        }
        return parseMatches(trimmed);
    }

    private List<LanguageToolMatchDto> parseMatches(String responseBody) {
        List<LanguageToolMatchDto> list = new ArrayList<>();
        try {
            JsonNode root = objectMapper.readTree(responseBody);
            JsonNode matchesNode = root.path("matches");
            if (matchesNode.isArray()) {
                for (JsonNode m : matchesNode) {
                    List<String> replacements = new ArrayList<>();
                    JsonNode replNode = m.path("replacements");
                    if (replNode.isArray()) {
                        for (JsonNode r : replNode) {
                            if (r.has("value")) replacements.add(r.path("value").asText());
                        }
                    }

                    JsonNode ruleNode = m.path("rule");
                    list.add(LanguageToolMatchDto.builder()
                            .message(m.path("message").asText())
                            .shortMessage(m.path("shortMessage").asText(null))
                            .offset(m.path("offset").asInt(0))
                            .length(m.path("length").asInt(0))
                            .ruleId(ruleNode.path("id").asText(""))
                            .ruleDescription(ruleNode.path("description").asText(""))
                            .issueType(ruleNode.path("issueType").asText("typographical"))
                            .replacements(replacements)
                            .build());
                }
            }
        } catch (Exception e) {
            log.error("Lỗi khi phân tích phản hồi từ LanguageTool: {}", e.getMessage());
        }
        return list;
    }

    private static boolean isPublicLanguageToolUrl(String url) {
        return url != null && url.toLowerCase(Locale.ROOT).contains("api.languagetool.org");
    }

    private static long resolveMinIntervalMs(long configuredMinIntervalMs, boolean publicApiMode) {
        if (configuredMinIntervalMs >= 0L) {
            return configuredMinIntervalMs;
        }
        return publicApiMode ? PUBLIC_API_DEFAULT_PACE_MS : 0L;
    }

    private static String normalizeLanguage(String language) {
        if (language == null || language.isBlank()) {
            return "en-US";
        }
        String trimmed = language.trim();
        return trimmed.length() <= 60 ? trimmed : trimmed.substring(0, 60);
    }

    private static String sha256Hex(String input) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(input.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder(digest.length * 2);
            for (byte b : digest) {
                sb.append(String.format("%02x", b));
            }
            return sb.toString();
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 không khả dụng", e);
        }
    }
}
