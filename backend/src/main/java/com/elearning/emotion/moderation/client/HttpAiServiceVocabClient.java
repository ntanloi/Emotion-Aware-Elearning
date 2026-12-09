package com.elearning.emotion.moderation.client;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestTemplate;

import jakarta.annotation.PreDestroy;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicLong;

@Component
@Slf4j
public class HttpAiServiceVocabClient implements AiServiceVocabClient {

    private static final long WARMUP_COOLDOWN_MS = 4 * 60 * 1000L;

    private final String baseUrl;
    private final boolean enabled;
    private final String secret;
    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;

    private final Map<String, VocabCheckResultDto> vocabCache = new ConcurrentHashMap<>();
    private final Map<String, List<String>> lemmaCache = new ConcurrentHashMap<>();
    private final AtomicLong lastWarmupAttemptMs = new AtomicLong(0L);
    private final AtomicBoolean warmupInFlight = new AtomicBoolean(false);
    private final ExecutorService warmupExecutor = Executors.newSingleThreadExecutor(r -> {
        Thread t = new Thread(r, "nlp-warmup");
        t.setDaemon(true);
        return t;
    });

    private volatile boolean lastAvailable = true;

    public HttpAiServiceVocabClient(
            @Value("${app.moderation.ai-service.url:http://localhost:8000}") String baseUrl,
            @Value("${app.moderation.ai-service.enabled:true}") boolean enabled,
            @Value("${app.ai-service.secret:}") String secret,
            @Value("${app.moderation.ai-service.timeout-ms:45000}") int timeoutMs,
            ObjectMapper objectMapper) {
        this.baseUrl = baseUrl.replaceAll("/+$", "");
        this.enabled = enabled;
        this.secret = secret != null ? secret.trim() : "";
        this.objectMapper = objectMapper;

        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(timeoutMs);
        factory.setReadTimeout(timeoutMs);
        this.restTemplate = new RestTemplate(factory);
    }

    @Override
    public Map<String, VocabCheckResultDto> checkVocabBatch(List<VocabCheckItemDto> items) {
        if (!enabled || items == null || items.isEmpty()) {
            return Collections.emptyMap();
        }

        Map<String, VocabCheckResultDto> resultMap = new HashMap<>();
        List<VocabCheckItemDto> toFetch = new ArrayList<>();

        for (VocabCheckItemDto item : items) {
            String wordKey = item.getWord().toLowerCase().trim();
            String cacheKey = buildVocabCacheKey(item);
            if (vocabCache.containsKey(cacheKey)) {
                resultMap.put(wordKey, vocabCache.get(cacheKey));
            } else {
                toFetch.add(item);
            }
        }

        if (toFetch.isEmpty()) {
            return resultMap;
        }

        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            if (!secret.isBlank()) {
                headers.set("X-Internal-Secret", secret);
            }

            Map<String, Object> payload = Collections.singletonMap("words", toFetch);
            HttpEntity<Map<String, Object>> request = new HttpEntity<>(payload, headers);

            String targetUrl = baseUrl + "/v1/vocab/check";
            ResponseEntity<String> response = restTemplate.postForEntity(targetUrl, request, String.class);

            if (response.getStatusCode().is2xxSuccessful() && response.getBody() != null) {
                lastAvailable = true;
                lastWarmupAttemptMs.set(System.currentTimeMillis());
                JsonNode root = objectMapper.readTree(response.getBody());
                JsonNode results = root.path("results");
                if (results.isArray()) {
                    for (int i = 0; i < results.size(); i++) {
                        JsonNode node = results.get(i);
                        VocabCheckResultDto dto = objectMapper.treeToValue(node, VocabCheckResultDto.class);
                        String wordKey = dto.getWord().toLowerCase().trim();
                        String cacheKey = i < toFetch.size() ? buildVocabCacheKey(toFetch.get(i)) : wordKey;
                        vocabCache.put(cacheKey, dto);
                        resultMap.put(wordKey, dto);
                    }
                }
                return resultMap;
            }
        } catch (Exception ex) {
            if (lastAvailable) {
                log.warn("Không thể kết nối ai-service từ điển tại {}: {}. Kích hoạt chế độ chịu lỗi.",
                        baseUrl, ex.getMessage());
                lastAvailable = false;
            }
        }

        return resultMap;
    }

    private static String buildVocabCacheKey(VocabCheckItemDto item) {
        String w = item.getWord() != null ? item.getWord().toLowerCase().trim() : "";
        String pos = item.getPartOfSpeech() != null ? item.getPartOfSpeech().toLowerCase().trim() : "";
        String ipa = item.getIpa() != null ? item.getIpa().trim() : "";
        return w + "|" + pos + "|" + ipa;
    }

    @Override
    public List<String> getLemmas(String text) {
        if (!enabled || text == null || text.isBlank()) {
            return Collections.emptyList();
        }

        String cacheKey = text.trim();
        if (lemmaCache.containsKey(cacheKey)) {
            return lemmaCache.get(cacheKey);
        }

        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            if (!secret.isBlank()) {
                headers.set("X-Internal-Secret", secret);
            }

            Map<String, Object> payload = Collections.singletonMap("text", text);
            HttpEntity<Map<String, Object>> request = new HttpEntity<>(payload, headers);

            String targetUrl = baseUrl + "/v1/text/lemma";
            ResponseEntity<String> response = restTemplate.postForEntity(targetUrl, request, String.class);

            if (response.getStatusCode().is2xxSuccessful() && response.getBody() != null) {
                lastAvailable = true;
                lastWarmupAttemptMs.set(System.currentTimeMillis());
                JsonNode root = objectMapper.readTree(response.getBody());
                JsonNode lemmasNode = root.path("lemmas");
                if (lemmasNode.isArray()) {
                    List<String> list = new ArrayList<>();
                    for (JsonNode l : lemmasNode) {
                        list.add(l.asText());
                    }
                    lemmaCache.put(cacheKey, list);
                    return list;
                }
            }
        } catch (Exception ex) {
            if (lastAvailable) {
                log.warn("Không thể kết nối ai-service lemma tại {}: {}. Kích hoạt chế độ chịu lỗi.",
                        baseUrl, ex.getMessage());
                lastAvailable = false;
            }
        }

        return Collections.emptyList();
    }

    @Override
    public boolean isAvailable() {
        return enabled && lastAvailable;
    }

    @Override
    public void warmupAsync() {
        if (!enabled || baseUrl.isBlank()) {
            return;
        }
        long now = System.currentTimeMillis();
        long prev = lastWarmupAttemptMs.get();
        if (prev > 0 && now - prev < WARMUP_COOLDOWN_MS) {
            return;
        }
        if (!warmupInFlight.compareAndSet(false, true)) {
            return;
        }
        if (!lastWarmupAttemptMs.compareAndSet(prev, now)) {
            warmupInFlight.set(false);
            return;
        }
        try {
            warmupExecutor.submit(() -> {
                try {
                    ResponseEntity<String> res = restTemplate.getForEntity(baseUrl + "/health", String.class);
                    if (res.getStatusCode().is2xxSuccessful()) {
                        lastAvailable = true;
                    }
                } catch (Exception ex) {
                    log.debug("Warmup NLP tai {} chua san sang: {}", baseUrl, ex.getMessage());
                } finally {
                    warmupInFlight.set(false);
                }
            });
        } catch (Exception ex) {
            warmupInFlight.set(false);
        }
    }

    @PreDestroy
    public void shutdown() {
        warmupExecutor.shutdownNow();
    }
}
