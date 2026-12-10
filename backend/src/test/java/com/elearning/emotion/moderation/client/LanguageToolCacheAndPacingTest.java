package com.elearning.emotion.moderation.client;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.http.HttpEntity;
import org.springframework.http.ResponseEntity;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class LanguageToolCacheAndPacingTest {

    private static final String PUBLIC_URL = "https://api.languagetool.org/v2/check";

    @Test
    void testDbCacheReuseAcrossInstancesAndInvalidationWhenEdited() {
        Map<String, String> dbStore = new ConcurrentHashMap<>();
        LlmCacheService cacheService = mock(LlmCacheService.class);

        when(cacheService.getCachedResult(anyString(), eq("LANGUAGETOOL"), eq("v2"), eq("en-US")))
                .thenAnswer(inv -> Optional.ofNullable(dbStore.get(inv.getArgument(0, String.class))));
        doAnswer(inv -> {
            String hash = inv.getArgument(0, String.class);
            String json = inv.getArgument(4, String.class);
            dbStore.put(hash, json);
            return null;
        }).when(cacheService).saveCache(anyString(), eq("LANGUAGETOOL"), eq("v2"), eq("en-US"), anyString());

        RestTemplate mockRest = mock(RestTemplate.class);
        String apiResponse = """
                {
                  "matches": [
                    {
                      "message": "Possible spelling mistake found.",
                      "shortMessage": "Spelling mistake",
                      "offset": 2,
                      "length": 7,
                      "rule": {
                        "id": "MORFOLOGIK_RULE_EN_US",
                        "description": "Possible spelling mistake",
                        "issueType": "misspelling"
                      },
                      "replacements": [{"value": "receive"}]
                    }
                  ]
                }
                """;
        when(mockRest.postForEntity(eq(PUBLIC_URL), any(), eq(String.class)))
                .thenReturn(ResponseEntity.ok(apiResponse));

        HttpLanguageToolClient client1 = new HttpLanguageToolClient(
                PUBLIC_URL, true, 10000, 0L, 60000L, new ObjectMapper(), cacheService);
        ReflectionTestUtils.setField(client1, "restTemplate", mockRest);

        List<LanguageToolMatchDto> first = client1.checkText("I recieve the package.", "en-US");
        assertEquals(1, first.size());
        assertEquals("MORFOLOGIK_RULE_EN_US", first.get(0).getRuleId());
        assertEquals(List.of("receive"), first.get(0).getReplacements());
        assertEquals(1, dbStore.size());
        String savedHash = dbStore.keySet().iterator().next();
        assertEquals(64, savedHash.length(), "SHA-256 hash phải đúng 64 ký tự cho CHAR(64)");

        // Client mới với RAM cache trống phải lấy lại kết quả từ DB cache, không gọi HTTP thêm.
        HttpLanguageToolClient client2 = new HttpLanguageToolClient(
                PUBLIC_URL, true, 10000, 0L, 60000L, new ObjectMapper(), cacheService);
        ReflectionTestUtils.setField(client2, "restTemplate", mockRest);

        List<LanguageToolMatchDto> rehit = client2.checkText("I recieve the package.", "en-US");
        assertEquals(1, rehit.size());
        assertEquals("MORFOLOGIK_RULE_EN_US", rehit.get(0).getRuleId());
        assertEquals(List.of("receive"), rehit.get(0).getReplacements());
        verify(mockRest, times(1)).postForEntity(eq(PUBLIC_URL), any(), eq(String.class));

        // Khi sửa câu văn, hash thay đổi -> cache miss -> phải gọi API lại.
        client2.checkText("I receive the package.", "en-US");
        verify(mockRest, times(2)).postForEntity(eq(PUBLIC_URL), any(), eq(String.class));
    }

    @Test
    void testPublicApiAutoPacingDefaultsAndEnforcement() {
        HttpLanguageToolClient clientPublic = new HttpLanguageToolClient(
                PUBLIC_URL, true, 10000, -1L, 60000L, new ObjectMapper(), null);
        assertTrue(clientPublic.isPublicApiMode());
        assertEquals(3200L, clientPublic.getMinIntervalMs());

        HttpLanguageToolClient clientLocal = new HttpLanguageToolClient(
                "http://localhost:8010/v2/check", true, 3000, new ObjectMapper());
        assertFalse(clientLocal.isPublicApiMode());
        assertEquals(0L, clientLocal.getMinIntervalMs());

        RestTemplate mockRest = mock(RestTemplate.class);
        when(mockRest.postForEntity(eq(PUBLIC_URL), any(), eq(String.class)))
                .thenReturn(ResponseEntity.ok("{\"matches\":[]}"));

        HttpLanguageToolClient pacedClient = new HttpLanguageToolClient(
                PUBLIC_URL, true, 10000, 80L, 60000L, new ObjectMapper(), null);
        ReflectionTestUtils.setField(pacedClient, "restTemplate", mockRest);

        long startMs = System.currentTimeMillis();
        pacedClient.checkText("Sentence number one.", "en-US");
        pacedClient.checkText("Sentence number two.", "en-US");
        long elapsedMs = System.currentTimeMillis() - startMs;
        assertTrue(elapsedMs >= 65L, "Giãn nhịp 80ms phải được áp dụng giữa 2 câu chưa có trong cache");

        // Lượt kiểm tra trùng nội dung phải trả về từ RAM cache ngay lập tức mà không chờ sleep.
        long hitStartMs = System.currentTimeMillis();
        pacedClient.checkText("Sentence number one.", "en-US");
        long hitElapsedMs = System.currentTimeMillis() - hitStartMs;
        assertTrue(hitElapsedMs < 40L, "Cache hit không được ngủ chờ giãn nhịp");
        verify(mockRest, times(2)).postForEntity(eq(PUBLIC_URL), any(), eq(String.class));
    }

    @Test
    @SuppressWarnings("unchecked")
    void testCooldownAutoRecoveryAndPublicApiTextLengthCap() throws InterruptedException {
        RestTemplate mockRest = mock(RestTemplate.class);
        when(mockRest.postForEntity(eq(PUBLIC_URL), any(), eq(String.class)))
                .thenThrow(new RestClientException("429 Too Many Requests"))
                .thenReturn(ResponseEntity.ok("{\"matches\":[]}"));

        HttpLanguageToolClient client = new HttpLanguageToolClient(
                PUBLIC_URL, true, 10000, 0L, 60L, new ObjectMapper(), null);
        ReflectionTestUtils.setField(client, "restTemplate", mockRest);

        assertTrue(client.isAvailable());
        assertTrue(client.checkText("First failing text.", "en-US").isEmpty());
        assertFalse(client.isAvailable(), "Phải tạm nghỉ ngay sau khi gặp lỗi HTTP/429");

        // Trong thời gian cooldown không gọi thêm request dư thừa.
        client.checkText("Skipped during cooldown.", "en-US");
        verify(mockRest, times(1)).postForEntity(eq(PUBLIC_URL), any(), eq(String.class));

        Thread.sleep(80L);
        assertTrue(client.isAvailable(), "Phải tự hồi phục trạng thái sẵn sàng sau khi hết cooldown");

        String longText = "a".repeat(20_100);
        client.checkText(longText, "en-US");

        ArgumentCaptor<HttpEntity<MultiValueMap<String, String>>> entityCaptor =
                ArgumentCaptor.forClass(HttpEntity.class);
        verify(mockRest, times(2)).postForEntity(eq(PUBLIC_URL), entityCaptor.capture(), eq(String.class));

        String sentText = entityCaptor.getValue().getBody().getFirst("text");
        assertNotNull(sentText);
        assertEquals(19_500, sentText.length(), "Chuỗi dài gửi lên Public API phải được giới hạn <= 19.500 ký tự");
    }
}
