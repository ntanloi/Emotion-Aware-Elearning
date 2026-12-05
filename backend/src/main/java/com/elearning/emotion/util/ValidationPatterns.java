package com.elearning.emotion.util;

import java.util.regex.Pattern;

public final class ValidationPatterns {
    private ValidationPatterns() {}

    // Tên/tiêu đề: có ít nhất 1 chữ cái hoặc chữ số
    public static final String HAS_LETTER_OR_DIGIT = "^(?=.*[\\p{L}\\p{N}]).+$";
    public static final String VOCAB_WORD = "^[a-zA-Z\\s\\-'.]+$";
    public static final String EN_SENTENCE = "^[A-Za-z0-9\\s.,!?'\"\\-:;()$%/]+$";
    public static final String HTTP_URL = "^https?://\\S+$";

    public static final String YOUTUBE_URL =
            "^https?://(?:www\\.|m\\.)?(?:youtube\\.com/(?:watch\\?(?:[^#\\s]*&)?v=|embed/|shorts/|live/)|youtu\\.be/)[A-Za-z0-9_-]+(?:[?&#]\\S*)?$";
    public static final String DRIVE_VIDEO_URL =
            "^https?://drive\\.google\\.com/file/d/[A-Za-z0-9_-]+(?:/[^\\s]*)?(?:\\?\\S*)?$";
    public static final String DIRECT_VIDEO_URL =
            "^https?://\\S+\\.(?:mp4|webm|ogg|m4v)(?:[?#]\\S*)?$";

    private static final Pattern YOUTUBE_PATTERN = Pattern.compile(YOUTUBE_URL, Pattern.CASE_INSENSITIVE);
    private static final Pattern DRIVE_VIDEO_PATTERN = Pattern.compile(DRIVE_VIDEO_URL, Pattern.CASE_INSENSITIVE);
    private static final Pattern DIRECT_VIDEO_PATTERN = Pattern.compile(DIRECT_VIDEO_URL, Pattern.CASE_INSENSITIVE);

    public static boolean isSupportedVideoUrl(String url) {
        if (url == null || url.isBlank()) return false;
        String trimmed = url.trim();
        return YOUTUBE_PATTERN.matcher(trimmed).matches()
                || DRIVE_VIDEO_PATTERN.matcher(trimmed).matches()
                || DIRECT_VIDEO_PATTERN.matcher(trimmed).matches();
    }
}
