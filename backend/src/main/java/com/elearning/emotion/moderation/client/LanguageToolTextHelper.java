package com.elearning.emotion.moderation.client;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Tiện ích lọc đoạn tiếng Anh thuần và định dạng thông báo lỗi LanguageTool dễ hiểu cho kiểm duyệt viên.
 */
public final class LanguageToolTextHelper {

    private static final int MAX_SUGGESTION_ITEMS = 5;
    private static final int MIN_ENGLISH_SEGMENT_LEN = 15;

    private static final Pattern VIETNAMESE_DIACRITIC_PATTERN = Pattern.compile(
            "[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ"
            + "ÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ]"
    );

    private static final Pattern HAS_ENGLISH_ALPHA_PATTERN = Pattern.compile("[a-zA-Z]{3,}");
    private static final Pattern WORD_TOKEN_PATTERN = Pattern.compile("[A-Za-z']+");
    private static final Pattern BLANK_PLACEHOLDER_PATTERN = Pattern.compile("_{2,}");
    private static final Pattern LINE_SPLIT_PATTERN = Pattern.compile("\\r?\\n");
    private static final Pattern SENTENCE_SPLIT_PATTERN = Pattern.compile("(?<=[.?!])\\s+");

    // Các từ tiếng Việt không dấu đặc trưng không trùng từ tiếng Anh thông dụng
    private static final Set<String> UNACCENTED_VIETNAMESE_MARKERS = Set.of(
            "khong", "nhung", "nguoi", "duoc", "nhieu", "cung", "chinh", "truoc",
            "nghe", "viet", "doc", "dich", "nghia", "dap", "chon", "giai", "thich",
            "khac", "giong", "thuong", "luon", "nay", "voi", "cua", "tuong", "hinh",
            "tranh", "doan", "cau", "hoi", "muc", "bai", "phan", "tieu", "chuan"
    );

    private LanguageToolTextHelper() {
    }

    public static boolean containsVietnamese(String text) {
        return text != null && VIETNAMESE_DIACRITIC_PATTERN.matcher(text).find();
    }

    /**
     * Trích xuất riêng các câu/dòng tiếng Anh thuần để kiểm tra chính tả/ngữ pháp,
     * loại bỏ hoàn toàn phần giải thích tiếng Việt hoặc câu điền khuyết có dấu gạch dưới '____'.
     */
    public static String extractEnglishForCheck(String text) {
        if (text == null || text.isBlank()) {
            return "";
        }

        List<String> englishSegments = new ArrayList<>();
        for (String rawLine : LINE_SPLIT_PATTERN.split(text)) {
            String line = rawLine.trim();
            if (line.isEmpty()) {
                continue;
            }
            if (!containsVietnamese(line)) {
                collectCleanSegments(line, englishSegments);
                continue;
            }
            // Một đoạn trên cùng một dòng có thể ghép "Transcript: (A)... Đáp án đúng: ..."
            for (String sentence : SENTENCE_SPLIT_PATTERN.split(line)) {
                String trimmedSentence = sentence.trim();
                if (!trimmedSentence.isEmpty() && !containsVietnamese(trimmedSentence)) {
                    collectCleanSegments(trimmedSentence, englishSegments);
                }
            }
        }

        return String.join("\n", englishSegments);
    }

    public static boolean isPureEnglishSentence(String text) {
        if (text == null) {
            return false;
        }
        String trimmed = text.trim();
        if (trimmed.length() < MIN_ENGLISH_SEGMENT_LEN || containsVietnamese(trimmed)) {
            return false;
        }
        if (BLANK_PLACEHOLDER_PATTERN.matcher(trimmed).find()) {
            return false;
        }
        if (!HAS_ENGLISH_ALPHA_PATTERN.matcher(trimmed).find()) {
            return false;
        }
        return countWordTokens(trimmed) >= 3 && !looksLikeUnaccentedVietnamese(trimmed);
    }

    public static boolean isTrivialFormattingNoise(LanguageToolMatchDto match) {
        if (match == null || match.getRuleId() == null) {
            return false;
        }
        String ruleId = match.getRuleId().toUpperCase(Locale.ROOT);
        return "WHITESPACE_RULE".equals(ruleId);
    }

    public static String extractSnippet(String sourceText, LanguageToolMatchDto match) {
        if (sourceText == null || match == null) {
            return "";
        }
        int offset = match.getOffset();
        int length = match.getLength();
        if (offset < 0 || length <= 0 || offset >= sourceText.length()) {
            return "";
        }
        int end = Math.min(sourceText.length(), offset + length);
        String snippet = sourceText.substring(offset, end).replaceAll("\\s+", " ").trim();
        if (snippet.length() > 60) {
            return snippet.substring(0, 57) + "...";
        }
        return snippet;
    }

    public static String formatReasonVi(LanguageToolMatchDto match, String snippet) {
        String quoted = (snippet != null && !snippet.isBlank()) ? "\"" + snippet + "\"" : "";
        String rawMsg = match != null && match.getMessage() != null ? match.getMessage().trim() : "";
        String issueType = match != null && match.getIssueType() != null
                ? match.getIssueType().toLowerCase(Locale.ROOT)
                : "";
        String lowerMsg = rawMsg.toLowerCase(Locale.ROOT);

        if (lowerMsg.contains("possible spelling mistake") || "misspelling".equals(issueType)) {
            return quoted.isEmpty()
                    ? "nghi ngờ sai chính tả từ tiếng Anh"
                    : "cụm từ " + quoted + " có thể bị sai chính tả";
        }
        if ("typographical".equals(issueType) || lowerMsg.contains("possible typo")) {
            return quoted.isEmpty()
                    ? "nghi vấn lỗi gõ phím / dấu câu"
                    : "lỗi gõ phím hoặc dấu câu ở " + quoted;
        }
        if ("grammar".equals(issueType)) {
            return quoted.isEmpty()
                    ? "lỗi ngữ pháp (" + rawMsg + ")"
                    : "lỗi ngữ pháp quanh " + quoted + " (" + rawMsg + ")";
        }
        return quoted.isEmpty() ? rawMsg : "quanh " + quoted + ": " + rawMsg;
    }

    public static String formatTopReplacements(
            String headerPrefix,
            String snippet,
            List<String> replacements,
            String fallbackMessage) {
        if (replacements == null || replacements.isEmpty()) {
            return fallbackMessage;
        }
        List<String> top = replacements.stream()
                .filter(s -> s != null && !s.isBlank())
                .map(String::trim)
                .distinct()
                .limit(MAX_SUGGESTION_ITEMS)
                .toList();
        if (top.isEmpty()) {
            return fallbackMessage;
        }
        String targetPart = (snippet != null && !snippet.isBlank()) ? " cho \"" + snippet + "\"" : "";
        String suffix = replacements.size() > top.size() ? ", ..." : "";
        return headerPrefix + targetPart + ": " + String.join(", ", top) + suffix;
    }

    private static void collectCleanSegments(String candidate, List<String> out) {
        for (String sentence : SENTENCE_SPLIT_PATTERN.split(candidate)) {
            if (isPureEnglishSentence(sentence)) {
                out.add(sentence.trim());
            }
        }
    }

    private static int countWordTokens(String text) {
        Matcher m = WORD_TOKEN_PATTERN.matcher(text);
        int count = 0;
        while (m.find()) {
            count++;
        }
        return count;
    }

    private static boolean looksLikeUnaccentedVietnamese(String text) {
        Matcher m = WORD_TOKEN_PATTERN.matcher(text.toLowerCase(Locale.ROOT));
        int viHits = 0;
        while (m.find()) {
            if (UNACCENTED_VIETNAMESE_MARKERS.contains(m.group())) {
                viHits++;
                if (viHits >= 2) {
                    return true;
                }
            }
        }
        return false;
    }
}
