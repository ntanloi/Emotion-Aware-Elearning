package com.elearning.emotion.security;

import com.elearning.emotion.config.JwtProperties;
import com.elearning.emotion.dto.UserAuthInfo;
import com.elearning.emotion.repository.UserRepository;
import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@DisplayName("JwtAuthFilter: Kiểm tra vô hiệu hóa phiên cũ (1 thiết bị đăng nhập)")
class JwtAuthFilterTest {

    @Mock
    private UserRepository userRepository;
    @Mock
    private FilterChain filterChain;

    private JwtService jwtService;
    private AuthInfoCache authInfoCache;
    private JwtAuthFilter filter;

    @BeforeEach
    void setUp() {
        JwtProperties props = new JwtProperties();
        props.setSecret("unit-test-secret-key-minimum-32-characters-long-123456");
        props.setAccessTokenMinutes(30);
        jwtService = new JwtService(props);
        authInfoCache = new AuthInfoCache();
        filter = new JwtAuthFilter(jwtService, authInfoCache, userRepository);
        SecurityContextHolder.clearContext();
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("Từ chối 401 SESSION_REPLACED khi token cũ (tv=1) gặp phiên mới (tv=2)")
    void rejectsOldTokenVersionWithSessionReplaced() throws Exception {
        String oldToken = jwtService.generateAccessToken("u-1", "STUDENT", 1);
        when(userRepository.findAuthInfoById("u-1"))
                .thenReturn(Optional.of(new UserAuthInfo("ACTIVE", 2)));

        MockHttpServletRequest req = new MockHttpServletRequest();
        req.addHeader("Authorization", "Bearer " + oldToken);
        MockHttpServletResponse res = new MockHttpServletResponse();

        filter.doFilter(req, res, filterChain);

        assertEquals(401, res.getStatus());
        assertTrue(res.getContentAsString().contains("SESSION_REPLACED"));
        assertNull(SecurityContextHolder.getContext().getAuthentication());
        verify(filterChain, never()).doFilter(any(), any());
    }

    @Test
    @DisplayName("Cho phép đi qua với token mới nhất (tv=2) và sau khi evict cache")
    void allowsLatestTokenVersionAfterCacheEvict() throws Exception {
        String oldToken = jwtService.generateAccessToken("u-1", "STUDENT", 1);
        String newToken = jwtService.generateAccessToken("u-1", "STUDENT", 2);

        when(userRepository.findAuthInfoById("u-1"))
                .thenReturn(Optional.of(new UserAuthInfo("ACTIVE", 1)))
                .thenReturn(Optional.of(new UserAuthInfo("ACTIVE", 2)));

        // Lần 1: token cũ vẫn được cache tv=1
        MockHttpServletRequest req1 = new MockHttpServletRequest();
        req1.addHeader("Authorization", "Bearer " + oldToken);
        MockHttpServletResponse res1 = new MockHttpServletResponse();
        filter.doFilter(req1, res1, filterChain);
        assertEquals(200, res1.getStatus());
        verify(filterChain, times(1)).doFilter(req1, res1);

        // Giả lập user đăng nhập thiết bị mới -> nâng tv=2 & evict cache
        authInfoCache.evict("u-1");
        SecurityContextHolder.clearContext();

        // Lần 2: token cũ bị chặn ngay lập tức
        MockHttpServletRequest reqOld = new MockHttpServletRequest();
        reqOld.addHeader("Authorization", "Bearer " + oldToken);
        MockHttpServletResponse resOld = new MockHttpServletResponse();
        filter.doFilter(reqOld, resOld, filterChain);
        assertEquals(401, resOld.getStatus());
        assertTrue(resOld.getContentAsString().contains("SESSION_REPLACED"));

        // Lần 3: token mới đi qua bình thường
        MockHttpServletRequest reqNew = new MockHttpServletRequest();
        reqNew.addHeader("Authorization", "Bearer " + newToken);
        MockHttpServletResponse resNew = new MockHttpServletResponse();
        filter.doFilter(reqNew, resNew, filterChain);
        assertEquals(200, resNew.getStatus());
        verify(filterChain, times(1)).doFilter(reqNew, resNew);
    }

    @Test
    @DisplayName("Từ chối 401 ACCOUNT_LOCKED khi tài khoản bị khóa dù khớp tv")
    void rejectsLockedAccountWithAccountLocked() throws Exception {
        String token = jwtService.generateAccessToken("u-1", "STUDENT", 2);
        when(userRepository.findAuthInfoById("u-1"))
                .thenReturn(Optional.of(new UserAuthInfo("LOCKED", 2)));

        MockHttpServletRequest req = new MockHttpServletRequest();
        req.addHeader("Authorization", "Bearer " + token);
        MockHttpServletResponse res = new MockHttpServletResponse();

        filter.doFilter(req, res, filterChain);

        assertEquals(401, res.getStatus());
        assertTrue(res.getContentAsString().contains("ACCOUNT_LOCKED"));
        verify(filterChain, never()).doFilter(any(), any());
    }
}
