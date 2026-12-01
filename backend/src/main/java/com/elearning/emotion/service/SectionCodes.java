package com.elearning.emotion.service;

import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.Set;

/**
 * BR-17: sidebar co dinh - Tu vung/Ngu phap/Part1..7/Chinh ta (10 ma muc hop le), cong them
 * cac ma CUSTOM_{uuid} do giao vien tu them (xem CourseCustomSection). Dung chung boi
 * ContentGroupService va ContentItemService de xac nhan sectionCode hop le truoc khi tao
 * Nhom/hoat dong truc tiep trong 1 muc sidebar cua khoa hoc.
 */
public final class SectionCodes {

    private static final Set<String> FIXED = Set.of(
            "VOCAB", "GRAMMAR", "PART1", "PART2", "PART3", "PART4", "PART5", "PART6", "PART7", "DICTATION");

    private SectionCodes() {}

    public static boolean isValid(String sectionCode) {
        return FIXED.contains(sectionCode) || (sectionCode != null && sectionCode.startsWith("CUSTOM_"));
    }

    public static boolean isStandard(String sectionCode) {
        if (sectionCode == null) return false;
        return FIXED.contains(sectionCode.trim().toUpperCase());
    }

    public static Set<String> parseCodes(String raw) {
        Set<String> result = new LinkedHashSet<>();
        if (raw == null || raw.isBlank()) {
            return result;
        }
        for (String token : raw.split(",")) {
            String clean = token.trim().toUpperCase();
            if (!clean.isEmpty() && FIXED.contains(clean)) {
                result.add(clean);
            }
        }
        return result;
    }

    public static String joinCodes(Collection<String> codes) {
        if (codes == null || codes.isEmpty()) {
            return null;
        }
        return String.join(",", codes);
    }
}
