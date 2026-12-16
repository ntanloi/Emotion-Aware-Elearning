package com.elearning.emotion.service;

import com.elearning.emotion.dto.*;
import com.elearning.emotion.entity.EmailOtpVerification;
import com.elearning.emotion.entity.PasswordResetToken;
import com.elearning.emotion.entity.User;
import com.elearning.emotion.repository.EmailOtpVerificationRepository;
import com.elearning.emotion.repository.PasswordResetTokenRepository;
import com.elearning.emotion.repository.UserRepository;
import com.elearning.emotion.security.AuthInfoCache;
import com.elearning.emotion.security.JwtService;
import com.elearning.emotion.security.RateLimiterService;
import com.elearning.emotion.service.realtime.RealtimePublisher;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.text.Normalizer;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
@Slf4j
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final PasswordResetTokenRepository passwordResetTokenRepository;
    private final EmailOtpVerificationRepository emailOtpVerificationRepository;
    private final AuthInfoCache authInfoCache;
    private final RateLimiterService rateLimiterService;
    private final EmailService emailService;
    private final NotificationService notificationService;

    @Autowired(required = false)
    private RealtimePublisher realtimePublisher;

    private static final Pattern FULL_NAME_PATTERN = Pattern.compile("^\\p{L}+(?: \\p{L}+)*$");
    private static final int FULL_NAME_MAX_LENGTH = 100;

    /**
     * Chỉ bật (true) khi chạy local/dev: khi gửi mail thất bại, trả OTP về client để test.
     * Production PHẢI để false, nếu không ai cũng lấy được OTP mà không cần mở hộp thư.
     */
    @Value("${app.auth.expose-dev-otp:false}")
    private boolean exposeDevOtp;

    /**
     * Chuẩn hóa NFC và kiểm tra họ và tên đăng ký:
     * không được trống, tối đa 100 ký tự, chỉ gồm chữ cái (có/không dấu) và khoảng trắng đơn giữa các từ.
     */
    static String validateAndNormalizeFullName(String fullName) {
        if (fullName == null || fullName.isBlank()) {
            throw new IllegalArgumentException("Họ và tên không được để trống");
        }
        String normalized = Normalizer.normalize(fullName, Normalizer.Form.NFC);
        if (normalized.length() > FULL_NAME_MAX_LENGTH) {
            throw new IllegalArgumentException("Họ và tên tối đa 100 ký tự");
        }
        if (!FULL_NAME_PATTERN.matcher(normalized).matches()) {
            throw new IllegalArgumentException(
                    "Họ và tên chỉ được chứa chữ cái (có dấu hoặc không dấu) và khoảng trắng đơn giữa các từ"
            );
        }
        return normalized;
    }

    /**
     * Gửi mã OTP xác thực đăng ký tài khoản qua Gmail
     */
    @Transactional
    public Map<String, Object> sendRegisterOtp(String email, String fullName, String clientIp) {
        if (email == null || email.isBlank()) {
            throw new IllegalArgumentException("Vui lòng nhập địa chỉ email");
        }
        String cleanFullName = validateAndNormalizeFullName(fullName);
        String cleanEmail = email.trim().toLowerCase();
        if (userRepository.existsByEmail(cleanEmail)) {
            throw new IllegalArgumentException("Địa chỉ email này đã được đăng ký tài khoản");
        }

        rateLimiterService.checkSendOtpRateLimit(clientIp, cleanEmail);

        // Sinh mã OTP 6 chữ số ngẫu nhiên
        String otpCode = String.format("%06d", new SecureRandom().nextInt(1_000_000));

        // Hủy các mã OTP chưa dùng trước đó của email này
        List<EmailOtpVerification> previousOtps = emailOtpVerificationRepository.findByEmailAndTypeAndUsedFalse(cleanEmail, "REGISTER");
        for (EmailOtpVerification old : previousOtps) {
            old.setUsed(true);
        }
        if (!previousOtps.isEmpty()) {
            emailOtpVerificationRepository.saveAll(previousOtps);
        }

        // Lưu bản ghi OTP mới với thời hạn 5 phút
        EmailOtpVerification verification = EmailOtpVerification.builder()
                .email(cleanEmail)
                .otpCode(otpCode)
                .type("REGISTER")
                .expiresAt(LocalDateTime.now().plusMinutes(5))
                .used(false)
                .attempts(0)
                .build();
        emailOtpVerificationRepository.save(verification);

        // Gửi email OTP (Brevo)
        boolean sent = emailService.sendRegisterOtpEmail(cleanEmail, cleanFullName, otpCode);
        log.info("[RegisterOTP] Đã tạo mã OTP cho {} (Gửi mail thành công: {})", cleanEmail, sent);

        return buildOtpResponse(cleanEmail, otpCode, sent);
    }

    @Transactional
    public AuthResponse register(RegisterRequest req) {
        if (!com.elearning.emotion.entity.Role.isValidRegisterRole(req.role())) {
            throw new IllegalArgumentException("Vai trò không hợp lệ. Chỉ chấp nhận STUDENT hoặc TEACHER");
        }
        String cleanFullName = validateAndNormalizeFullName(req.fullName());
        String cleanEmail = req.email().trim().toLowerCase();
        if (userRepository.existsByEmail(cleanEmail)) {
            throw new IllegalArgumentException("Email đã được sử dụng");
        }

        // Kiểm tra mã OTP nếu client truyền vào hoặc bắt buộc xác thực email
        if (req.otp() == null || req.otp().isBlank()) {
            throw new IllegalArgumentException("Vui lòng nhập mã xác thực OTP gửi qua email");
        }

        EmailOtpVerification otpRecord = emailOtpVerificationRepository
                .findTopByEmailAndTypeAndUsedFalseOrderByCreatedAtDesc(cleanEmail, "REGISTER")
                .orElseThrow(() -> new IllegalArgumentException("Mã OTP không tồn tại hoặc đã hết hạn. Vui lòng nhấn gửi lại mã."));

        if (otpRecord.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw new IllegalArgumentException("Mã OTP đã hết hạn (chỉ có hiệu lực trong 5 phút). Vui lòng gửi lại mã mới.");
        }

        if (otpRecord.getAttempts() >= 5) {
            throw new IllegalArgumentException("Mã OTP đã bị vô hiệu hóa do nhập sai quá 5 lần. Vui lòng yêu cầu mã mới.");
        }

        if (!otpRecord.getOtpCode().equals(req.otp().trim())) {
            otpRecord.setAttempts(otpRecord.getAttempts() + 1);
            emailOtpVerificationRepository.save(otpRecord);
            int remain = Math.max(0, 5 - otpRecord.getAttempts());
            throw new IllegalArgumentException("Mã OTP không chính xác. Bạn còn " + remain + " lần thử.");
        }

        // Đánh dấu mã OTP đã sử dụng
        otpRecord.setUsed(true);
        emailOtpVerificationRepository.save(otpRecord);

        String normalizedRole = req.role().trim().toUpperCase();
        // Quy trình xét duyệt giảng viên: người dùng đăng ký TEACHER sẽ được gán trạng thái PENDING_APPROVAL
        String initialStatus = "TEACHER".equals(normalizedRole) ? "PENDING_APPROVAL" : "ACTIVE";

        User user = User.builder()
                .fullName(cleanFullName)
                .email(cleanEmail)
                .passwordHash(passwordEncoder.encode(req.password()))
                .role(normalizedRole)
                .status(initialStatus)
                .emailVerified(true)
                .build();
        user = userRepository.save(user);

        int tv = user.getTokenVersion() != null ? user.getTokenVersion() : 0;
        String token = jwtService.generateAccessToken(user.getId(), user.getRole(), tv);
        return new AuthResponse(token, user.getId(), user.getFullName(), user.getRole(), user.getStatus());
    }

    public AuthResponse login(LoginRequest req) {
        User user = userRepository.findByEmail(req.email())
                .orElseThrow(() -> new IllegalArgumentException("Sai email hoặc mật khẩu"));
        if (!passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            throw new IllegalArgumentException("Sai email hoặc mật khẩu");
        }
        if ("LOCKED".equalsIgnoreCase(user.getStatus())) {
            String reason = user.getStatusReason() != null && !user.getStatusReason().isBlank()
                    ? user.getStatusReason()
                    : "Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên.";
            throw new IllegalStateException("Tài khoản đã bị khóa: " + reason);
        }

        int currentTv = user.getTokenVersion() != null ? user.getTokenVersion() : 0;
        int nextTv = currentTv + 1;
        user.setTokenVersion(nextTv);
        user.setLastLoginAt(LocalDateTime.now());
        userRepository.save(user);

        // Hủy cache ngay sau khi DB đã lưu để token trên thiết bị cũ mất hiệu lực tức thì
        authInfoCache.evict(user.getId());

        // Đẩy sự kiện SSE để trình duyệt đang mở ở thiết bị cũ tự động đăng xuất ngay lập tức
        if (realtimePublisher != null) {
            try {
                realtimePublisher.publishToUser(user.getId(), "session-revoked", Map.of(
                        "tokenVersion", nextTv,
                        "reason", "SESSION_REPLACED",
                        "message", "Tài khoản đã được đăng nhập ở thiết bị hoặc trình duyệt khác."
                ));
            } catch (Exception ex) {
                log.warn("[AuthService] Không thể phát sự kiện session-revoked cho user {}: {}", user.getId(), ex.getMessage());
            }
        }

        String token = jwtService.generateAccessToken(user.getId(), user.getRole(), nextTv);
        return new AuthResponse(token, user.getId(), user.getFullName(), user.getRole(), user.getStatus());
    }

    /**
     * H5 Item 2: Yêu cầu đặt lại mật khẩu - Gửi mã OTP xác thực qua Gmail
     */
    @Transactional
    public Map<String, Object> requestPasswordReset(String email, String clientIp) {
        if (email == null || email.isBlank()) {
            throw new IllegalArgumentException("Vui lòng nhập địa chỉ email");
        }
        String cleanEmail = email.trim().toLowerCase();
        rateLimiterService.checkForgotPasswordRateLimit(clientIp, cleanEmail);

        User user = userRepository.findByEmail(cleanEmail).orElse(null);
        if (user == null) {
            // Chống user enumeration: thông báo như nhau để bảo mật
            return Map.of(
                    "success", true,
                    "message", "Nếu email đã được đăng ký, mã xác thực OTP đã được gửi đến hòm thư " + cleanEmail + "."
            );
        }

        // Hủy các mã OTP RESET_PASSWORD chưa dùng cũ của email này
        List<EmailOtpVerification> oldList = emailOtpVerificationRepository
                .findByEmailAndTypeAndUsedFalse(cleanEmail, "RESET_PASSWORD");
        for (EmailOtpVerification old : oldList) {
            old.setUsed(true);
        }
        emailOtpVerificationRepository.saveAll(oldList);

        // Sinh mã OTP 6 chữ số ngẫu nhiên
        String otpCode = String.format("%06d", new java.security.SecureRandom().nextInt(1_000_000));
        EmailOtpVerification verification = EmailOtpVerification.builder()
                .email(cleanEmail)
                .otpCode(otpCode)
                .type("RESET_PASSWORD")
                .expiresAt(LocalDateTime.now().plusMinutes(5))
                .used(false)
                .attempts(0)
                .build();
        emailOtpVerificationRepository.save(verification);

        // Gửi email OTP (Brevo)
        boolean sent = emailService.sendResetPasswordOtpEmail(cleanEmail, user.getFullName(), otpCode);
        log.info("[PasswordResetOTP] Đã tạo mã OTP đặt lại mật khẩu cho {} (Gửi mail thành công: {})",
                cleanEmail, sent);

        return buildOtpResponse(cleanEmail, otpCode, sent);
    }

    /**
     * Dựng response sau khi gửi OTP.
     * - Gửi thành công: chỉ trả thông báo.
     * - Gửi thất bại + bật expose-dev-otp (local): trả OTP để test.
     * - Gửi thất bại ở production: báo lỗi (transaction rollback, OTP không được lưu), KHÔNG lộ OTP.
     */
    private Map<String, Object> buildOtpResponse(String cleanEmail, String otpCode, boolean sent) {
        if (sent) {
            return Map.of(
                    "success", true,
                    "message", "Mã xác thực OTP đã được gửi đến email " + cleanEmail + ". Vui lòng kiểm tra hộp thư.",
                    "devOtp", ""
            );
        }
        if (exposeDevOtp) {
            return Map.of(
                    "success", true,
                    "message", "[Môi trường DEV] Không gửi được email. Mã OTP kiểm thử của bạn là: " + otpCode,
                    "devOtp", otpCode
            );
        }
        throw new IllegalArgumentException("Không thể gửi email xác thực lúc này. Vui lòng thử lại sau ít phút.");
    }

    /**
     * H5 Item 2: Đặt lại mật khẩu mới bằng mã OTP hoặc token băm
     */
    @Transactional
    public Map<String, Object> resetPassword(ResetPasswordRequest req) {
        if (req.newPassword() == null || req.newPassword().length() < 6) {
            throw new IllegalArgumentException("Mật khẩu mới phải có ít nhất 6 ký tự");
        }

        // 1. Luồng đặt lại mật khẩu bằng mã OTP gửi qua Gmail
        if (req.email() != null && !req.email().isBlank() && req.otp() != null && !req.otp().isBlank()) {
            String cleanEmail = req.email().trim().toLowerCase();
            String cleanOtp = req.otp().trim();

            EmailOtpVerification verification = emailOtpVerificationRepository
                    .findTopByEmailAndTypeAndUsedFalseOrderByCreatedAtDesc(cleanEmail, "RESET_PASSWORD")
                    .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy mã OTP đặt lại mật khẩu hoặc mã đã được sử dụng. Vui lòng bấm gửi lại mã."));

            if (verification.getExpiresAt().isBefore(LocalDateTime.now())) {
                throw new IllegalArgumentException("Mã OTP đã hết hạn (chỉ có hiệu lực trong 5 phút). Vui lòng gửi lại mã mới.");
            }

            int attempts = verification.getAttempts() != null ? verification.getAttempts() : 0;
            if (attempts >= 5) {
                throw new IllegalArgumentException("Mã OTP đã bị khóa do nhập sai quá 5 lần. Vui lòng bấm gửi lại mã mới.");
            }

            if (!verification.getOtpCode().equals(cleanOtp)) {
                verification.setAttempts(attempts + 1);
                emailOtpVerificationRepository.save(verification);
                int remaining = 5 - (attempts + 1);
                throw new IllegalArgumentException("Mã xác thực OTP không chính xác. Bạn còn " + remaining + " lần thử.");
            }

            // OTP hợp lệ -> đánh dấu đã dùng
            verification.setUsed(true);
            emailOtpVerificationRepository.save(verification);

            User user = userRepository.findByEmail(cleanEmail)
                    .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản người dùng với email " + cleanEmail));

            user.setPasswordHash(passwordEncoder.encode(req.newPassword()));
            int currentTv = user.getTokenVersion() != null ? user.getTokenVersion() : 0;
            user.setTokenVersion(currentTv + 1);
            userRepository.save(user);

            authInfoCache.evict(user.getId());
            notificationService.send(user.getId(), "Đặt lại mật khẩu thành công",
                    "Mật khẩu tài khoản E-Learning AI của bạn đã được thay đổi thành công.",
                    "SYSTEM", user.getId(), "/profile");

            log.info("[PasswordResetOTP] Đặt lại mật khẩu bằng OTP thành công cho user: {}", cleanEmail);
            return Map.of("success", true, "message", "Đặt lại mật khẩu thành công. Vui lòng đăng nhập với mật khẩu mới.");
        }

        // 2. Luồng đặt lại mật khẩu bằng token SHA-256 (tương thích ngược)
        if (req.token() != null && !req.token().isBlank()) {
            return resetPasswordWithToken(req.token().trim(), req.newPassword());
        }

        throw new IllegalArgumentException("Vui lòng cung cấp mã OTP và email hoặc mã xác thực hợp lệ");
    }

    public Map<String, Object> resetPassword(String rawToken, String newPassword) {
        return resetPassword(new ResetPasswordRequest(rawToken, newPassword));
    }

    private Map<String, Object> resetPasswordWithToken(String rawToken, String newPassword) {
        String tokenHash = sha256(rawToken);
        PasswordResetToken resetToken = passwordResetTokenRepository
                .findByTokenHashAndUsedFalseAndExpiresAtAfter(tokenHash, LocalDateTime.now())
                .orElseThrow(() -> new IllegalArgumentException("Mã xác thực không hợp lệ hoặc đã hết hạn. Vui lòng yêu cầu lại."));

        User user = resetToken.getUser();
        user.setPasswordHash(passwordEncoder.encode(newPassword));

        int currentTv = user.getTokenVersion() != null ? user.getTokenVersion() : 0;
        user.setTokenVersion(currentTv + 1);
        userRepository.save(user);

        resetToken.setUsed(true);
        passwordResetTokenRepository.save(resetToken);

        authInfoCache.evict(user.getId());
        log.info("[PasswordReset] Đặt lại mật khẩu thành công bằng token cho user: {}", user.getId());
        return Map.of("success", true, "message", "Đặt lại mật khẩu thành công. Vui lòng đăng nhập với mật khẩu mới.");
    }

    public UserProfileDto getProfile(String userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy người dùng"));
        return UserProfileDto.from(user);
    }

    @Transactional
    public UserProfileDto updateProfile(String userId, UpdateProfileRequest req) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy người dùng"));

        if (req.fullName() != null && !req.fullName().isBlank()) {
            user.setFullName(req.fullName().trim());
        }
        if (req.bankId() != null) {
            user.setBankId(req.bankId().trim());
        }
        if (req.bankAccountNo() != null) {
            user.setBankAccountNo(req.bankAccountNo().trim());
        }
        if (req.bankAccountName() != null) {
            user.setBankAccountName(req.bankAccountName().trim().toUpperCase());
        }

        // H5 Item 5: Ghi nhận sự đồng ý dùng camera
        if (req.cameraConsentVersion() != null && !req.cameraConsentVersion().isBlank()) {
            user.setCameraConsentVersion(req.cameraConsentVersion().trim());
            user.setCameraConsentAt(LocalDateTime.now());
        }

        User saved = userRepository.save(user);
        return UserProfileDto.from(saved);
    }

    private String sha256(String input) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(input.getBytes(StandardCharsets.UTF_8));
            StringBuilder hexString = new StringBuilder();
            for (byte b : hash) {
                String hex = Integer.toHexString(0xff & b);
                if (hex.length() == 1) hexString.append('0');
                hexString.append(hex);
            }
            return hexString.toString();
        } catch (NoSuchAlgorithmException e) {
            throw new RuntimeException("Lỗi thuật toán SHA-256", e);
        }
    }
}
