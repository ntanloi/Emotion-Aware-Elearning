package com.elearning.emotion.moderation.engine;

import com.elearning.emotion.entity.*;
import com.elearning.emotion.moderation.model.ModerationContext;
import com.elearning.emotion.moderation.model.RuleIssue;

import java.util.*;

/**
 * Resolves moderation issue targets (COURSE, SECTION, GROUP, ITEM, QUESTION, PASSAGE, VOCAB_WORD, MEDIA)
 * to concrete ContentItem and UI anchor locations for both Moderator review and Teacher fix navigation.
 */
public final class ModerationTargetResolver {

    public record ResolvedIssueTarget(
            String contentItemId,
            String anchorType,
            String anchorId,
            String targetTitle,
            String sectionCode,
            String anchorLabel
    ) {}

    private final String courseId;
    private final Map<String, ContentGroup> groupById = new HashMap<>();
    private final Map<String, ContentItem> itemById = new HashMap<>();
    private final Map<String, Question> questionById = new HashMap<>();
    private final Map<String, Integer> questionOrderById = new HashMap<>();
    private final Map<String, Passage> passageById = new HashMap<>();
    private final Map<String, Integer> passageOrderById = new HashMap<>();
    private final Map<String, VocabWord> vocabWordById = new HashMap<>();
    private final Map<String, ContentItem> vocabItemByWordId = new HashMap<>();
    private final Map<String, Set<String>> vocabItemIdsByWordId = new HashMap<>();
    private final Map<String, ResolvedIssueTarget> mediaLocations = new HashMap<>();
    private final Map<String, Set<String>> mediaContentItemIds = new HashMap<>();
    private final Map<String, ContentItem> firstItemByGroupId = new HashMap<>();
    private final Map<String, List<ContentItem>> itemsBySectionCode = new HashMap<>();

    private ModerationTargetResolver(String courseId) {
        this.courseId = courseId;
    }

    public static ModerationTargetResolver from(Course course, ModerationContext modCtx) {
        String cid = course != null ? course.getId() : null;
        ModerationTargetResolver resolver = new ModerationTargetResolver(cid);
        if (modCtx == null) {
            return resolver;
        }

        if (modCtx.getCourse() != null && modCtx.getCourse().getCoverMedia() != null
                && modCtx.getCourse().getCoverMedia().getId() != null) {
            resolver.mediaLocations.putIfAbsent(
                    modCtx.getCourse().getCoverMedia().getId(),
                    new ResolvedIssueTarget(null, "COURSE", cid, "Thông tin chung khóa học", null, "Ảnh bìa khóa học")
            );
        }

        if (modCtx.getGroups() != null) {
            for (ContentGroup g : modCtx.getGroups()) {
                if (g != null && g.getId() != null) {
                    resolver.groupById.put(g.getId(), g);
                }
            }
        }

        if (modCtx.getItems() != null) {
            for (ContentItem item : modCtx.getItems()) {
                if (item == null || item.getId() == null) continue;
                resolver.itemById.put(item.getId(), item);

                if (item.getSectionCode() != null && !item.getSectionCode().isBlank()) {
                    resolver.itemsBySectionCode
                            .computeIfAbsent(item.getSectionCode().toUpperCase(), k -> new ArrayList<>())
                            .add(item);
                }
                if (item.getGroup() != null && item.getGroup().getId() != null) {
                    resolver.firstItemByGroupId.putIfAbsent(item.getGroup().getId(), item);
                }
                if (item.getVideoMedia() != null && item.getVideoMedia().getId() != null) {
                    String mediaId = item.getVideoMedia().getId();
                    resolver.mediaLocations.putIfAbsent(
                            mediaId,
                            new ResolvedIssueTarget(
                                    item.getId(), "ITEM", item.getId(), item.getTitle(), item.getSectionCode(), "Video bài giảng")
                    );
                    resolver.mediaContentItemIds.computeIfAbsent(mediaId, k -> new HashSet<>()).add(item.getId());
                }
            }
        }

        if (modCtx.getPassages() != null) {
            Map<String, Integer> itemPassageSeq = new HashMap<>();
            for (Passage p : modCtx.getPassages()) {
                if (p == null || p.getId() == null) continue;
                resolver.passageById.put(p.getId(), p);
                ContentItem ci = p.getContentItem();
                String ciId = ci != null ? ci.getId() : null;
                String ciTitle = ci != null ? ci.getTitle() : null;
                String ciSec = ci != null ? ci.getSectionCode() : null;
                if (ciId != null) {
                    int idx = itemPassageSeq.merge(ciId, 1, Integer::sum);
                    resolver.passageOrderById.put(p.getId(), idx);
                    String pLabel = "Đoạn văn #" + idx;
                    ResolvedIssueTarget target = new ResolvedIssueTarget(ciId, "PASSAGE", p.getId(), ciTitle, ciSec, pLabel);
                    if (p.getAudio() != null && p.getAudio().getId() != null) {
                        String mid = p.getAudio().getId();
                        resolver.mediaLocations.putIfAbsent(mid, target);
                        resolver.mediaContentItemIds.computeIfAbsent(mid, k -> new HashSet<>()).add(ciId);
                    }
                    if (p.getImage() != null && p.getImage().getId() != null) {
                        String mid = p.getImage().getId();
                        resolver.mediaLocations.putIfAbsent(mid, target);
                        resolver.mediaContentItemIds.computeIfAbsent(mid, k -> new HashSet<>()).add(ciId);
                    }
                }
            }
        }

        if (modCtx.getQuestions() != null) {
            Map<String, Integer> itemQuestionSeq = new HashMap<>();
            for (Question q : modCtx.getQuestions()) {
                if (q == null || q.getId() == null) continue;
                resolver.questionById.put(q.getId(), q);
                ContentItem ci = q.getContentItem();
                String ciId = ci != null ? ci.getId() : null;
                String ciTitle = ci != null ? ci.getTitle() : null;
                String ciSec = ci != null ? ci.getSectionCode() : null;
                if (ciId != null) {
                    int idx = itemQuestionSeq.merge(ciId, 1, Integer::sum);
                    resolver.questionOrderById.put(q.getId(), idx);
                    String qLabel = resolver.formatQuestionLabel(q);
                    ResolvedIssueTarget target = new ResolvedIssueTarget(ciId, "QUESTION", q.getId(), ciTitle, ciSec, qLabel);
                    if (q.getAudio() != null && q.getAudio().getId() != null) {
                        String mid = q.getAudio().getId();
                        resolver.mediaLocations.putIfAbsent(mid, target);
                        resolver.mediaContentItemIds.computeIfAbsent(mid, k -> new HashSet<>()).add(ciId);
                    }
                    if (q.getImage() != null && q.getImage().getId() != null) {
                        String mid = q.getImage().getId();
                        resolver.mediaLocations.putIfAbsent(mid, target);
                        resolver.mediaContentItemIds.computeIfAbsent(mid, k -> new HashSet<>()).add(ciId);
                    }
                }
            }
        }

        if (modCtx.getVocabSetItems() != null) {
            for (VocabSetItem vsi : modCtx.getVocabSetItems()) {
                if (vsi == null || vsi.getWord() == null || vsi.getWord().getId() == null) continue;
                resolver.vocabWordById.putIfAbsent(vsi.getWord().getId(), vsi.getWord());
                if (vsi.getContentItem() != null && vsi.getContentItem().getId() != null) {
                    String wordId = vsi.getWord().getId();
                    resolver.vocabItemByWordId.putIfAbsent(wordId, vsi.getContentItem());
                    resolver.vocabItemIdsByWordId.computeIfAbsent(wordId, k -> new HashSet<>())
                            .add(vsi.getContentItem().getId());
                }
            }
        }

        if (modCtx.getVocabWords() != null) {
            for (VocabWord w : modCtx.getVocabWords()) {
                if (w == null || w.getId() == null) continue;
                resolver.vocabWordById.putIfAbsent(w.getId(), w);
                ContentItem ci = resolver.vocabItemByWordId.get(w.getId());
                Set<String> ownerItemIds = resolver.vocabItemIdsByWordId.getOrDefault(w.getId(), Collections.emptySet());
                if (ci != null) {
                    ResolvedIssueTarget target = new ResolvedIssueTarget(
                            ci.getId(), "VOCAB_WORD", w.getId(), ci.getTitle(), ci.getSectionCode(), formatVocabLabel(w));
                    registerMediaForWord(resolver, w.getImage(), target, ownerItemIds);
                    registerMediaForWord(resolver, w.getAudioUk(), target, ownerItemIds);
                    registerMediaForWord(resolver, w.getAudioUs(), target, ownerItemIds);
                }
            }
        }

        if (modCtx.getVocabExamples() != null) {
            for (VocabExample ex : modCtx.getVocabExamples()) {
                if (ex == null || ex.getWord() == null || ex.getWord().getId() == null) continue;
                String wordId = ex.getWord().getId();
                VocabWord word = resolver.vocabWordById.getOrDefault(wordId, ex.getWord());
                ContentItem ci = resolver.vocabItemByWordId.get(wordId);
                Set<String> ownerItemIds = resolver.vocabItemIdsByWordId.getOrDefault(wordId, Collections.emptySet());
                if (ci != null && ex.getAudio() != null && ex.getAudio().getId() != null) {
                    ResolvedIssueTarget target = new ResolvedIssueTarget(
                            ci.getId(), "VOCAB_WORD", wordId, ci.getTitle(), ci.getSectionCode(), formatVocabLabel(word));
                    registerMediaForWord(resolver, ex.getAudio(), target, ownerItemIds);
                }
            }
        }

        return resolver;
    }

    private static void registerMediaForWord(
            ModerationTargetResolver resolver,
            MediaAsset media,
            ResolvedIssueTarget target,
            Set<String> ownerItemIds) {
        if (media == null || media.getId() == null) return;
        resolver.mediaLocations.putIfAbsent(media.getId(), target);
        if (!ownerItemIds.isEmpty()) {
            resolver.mediaContentItemIds.computeIfAbsent(media.getId(), k -> new HashSet<>()).addAll(ownerItemIds);
        }
    }

    private static String formatVocabLabel(VocabWord word) {
        if (word == null || word.getWord() == null || word.getWord().isBlank()) return null;
        return "Từ: \"" + word.getWord().trim() + "\"";
    }

    private String formatQuestionLabel(Question q) {
        if (q == null) return null;
        int idx = questionOrderById.getOrDefault(q.getId(), 0);
        String base = idx > 0 ? ("Câu #" + idx) : "Câu hỏi";
        if (q.getSourceVocabWord() != null && q.getSourceVocabWord().getWord() != null
                && !q.getSourceVocabWord().getWord().isBlank()) {
            return base + " (\"" + q.getSourceVocabWord().getWord().trim() + "\")";
        }
        return base;
    }

    private String formatPassageLabel(Passage p) {
        if (p == null) return null;
        int idx = passageOrderById.getOrDefault(p.getId(), 0);
        return idx > 0 ? ("Đoạn văn #" + idx) : "Đoạn văn";
    }

    public ResolvedIssueTarget resolve(ModerationIssue mi) {
        if (mi == null) {
            return new ResolvedIssueTarget(null, null, null, null, null, null);
        }
        return resolve(mi.getTargetType(), mi.getTargetId(), mi.getRuleId());
    }

    public ResolvedIssueTarget resolve(RuleIssue ri) {
        if (ri == null) {
            return new ResolvedIssueTarget(null, null, null, null, null, null);
        }
        return resolve(ri.getTargetType(), ri.getTargetId(), ri.getRuleId());
    }

    public ResolvedIssueTarget resolve(String rawTargetType, String targetId, String ruleId) {
        String targetType = rawTargetType != null ? rawTargetType.trim().toUpperCase() : "";

        if ("COURSE".equals(targetType)) {
            return new ResolvedIssueTarget(null, "COURSE", courseId, "Thông tin chung khóa học", null, null);
        }
        if ("ITEM".equals(targetType) && targetId != null) {
            ContentItem item = itemById.get(targetId);
            return new ResolvedIssueTarget(
                    targetId,
                    "ITEM",
                    targetId,
                    item != null ? item.getTitle() : null,
                    item != null ? item.getSectionCode() : null,
                    null
            );
        }
        if ("QUESTION".equals(targetType) && targetId != null) {
            Question q = questionById.get(targetId);
            ContentItem ci = q != null ? q.getContentItem() : null;
            if (ci != null) {
                return new ResolvedIssueTarget(
                        ci.getId(), "QUESTION", targetId, ci.getTitle(), ci.getSectionCode(), formatQuestionLabel(q));
            }
        }
        if ("PASSAGE".equals(targetType) && targetId != null) {
            Passage p = passageById.get(targetId);
            ContentItem ci = p != null ? p.getContentItem() : null;
            if (ci != null) {
                return new ResolvedIssueTarget(
                        ci.getId(), "PASSAGE", targetId, ci.getTitle(), ci.getSectionCode(), formatPassageLabel(p));
            }
        }
        if (("VOCAB_WORD".equals(targetType) || "VOCAB".equals(targetType)) && targetId != null) {
            ContentItem ci = vocabItemByWordId.get(targetId);
            VocabWord w = vocabWordById.get(targetId);
            if (ci != null) {
                return new ResolvedIssueTarget(
                        ci.getId(), "VOCAB_WORD", targetId, ci.getTitle(), ci.getSectionCode(), formatVocabLabel(w));
            }
        }
        if ("MEDIA".equals(targetType) && targetId != null) {
            ResolvedIssueTarget mediaTarget = mediaLocations.get(targetId);
            if (mediaTarget != null) {
                return mediaTarget;
            }
        }
        if ("GROUP".equals(targetType) && targetId != null) {
            ContentItem first = firstItemByGroupId.get(targetId);
            ContentGroup group = groupById.get(targetId);
            String sec = first != null && first.getSectionCode() != null
                    ? first.getSectionCode()
                    : (group != null ? group.getSectionCode() : null);
            String title = first != null
                    ? first.getTitle()
                    : (group != null ? group.getTitle() : null);
            String groupLabel = group != null && group.getTitle() != null && !group.getTitle().isBlank()
                    ? ("Nhóm: \"" + group.getTitle() + "\"")
                    : null;
            return new ResolvedIssueTarget(
                    first != null ? first.getId() : null,
                    "GROUP",
                    targetId,
                    title,
                    sec,
                    groupLabel
            );
        }
        if ("SECTION".equals(targetType) && targetId != null) {
            String upperSec = targetId.toUpperCase();
            ContentItem best = pickSectionItem(upperSec, ruleId);
            return new ResolvedIssueTarget(
                    best != null ? best.getId() : null,
                    "SECTION",
                    upperSec,
                    best != null ? best.getTitle() : null,
                    upperSec,
                    null
            );
        }
        return new ResolvedIssueTarget(null, targetType.isEmpty() ? null : targetType, targetId, null, null, null);
    }

    /**
     * Kiểm tra một RuleIssue có trực tiếp thuộc về contentItemId cụ thể hay không
     * (bao gồm cả VocabWord / Media được gắn ở nhiều bộ từ vựng/bài học).
     */
    public boolean belongsToContentItem(RuleIssue ri, String contentItemId) {
        if (ri == null || contentItemId == null) return false;
        String targetType = ri.getTargetType() != null ? ri.getTargetType().trim().toUpperCase() : "";
        String targetId = ri.getTargetId();

        if (("VOCAB_WORD".equals(targetType) || "VOCAB".equals(targetType)) && targetId != null) {
            Set<String> itemIds = vocabItemIdsByWordId.get(targetId);
            if (itemIds != null && itemIds.contains(contentItemId)) {
                return true;
            }
        }
        if ("MEDIA".equals(targetType) && targetId != null) {
            Set<String> itemIds = mediaContentItemIds.get(targetId);
            if (itemIds != null && itemIds.contains(contentItemId)) {
                return true;
            }
        }
        ResolvedIssueTarget resolved = resolve(ri);
        if (resolved.contentItemId() != null) {
            return contentItemId.equals(resolved.contentItemId());
        }
        if (targetId != null && contentItemId.equals(targetId)) {
            return true;
        }
        ContentItem item = itemById.get(contentItemId);
        return item != null && item.getTitle() != null && ri.getMessage() != null
                && ri.getMessage().contains("'" + item.getTitle() + "'");
    }

    private ContentItem pickSectionItem(String sectionCode, String ruleId) {
        List<ContentItem> secItems = itemsBySectionCode.getOrDefault(sectionCode, List.of());
        if (secItems.isEmpty()) return null;

        String preferredType = null;
        if ("VOCAB".equals(sectionCode)) {
            preferredType = "VOCAB_SET";
        } else if ("DICTATION".equals(sectionCode)) {
            preferredType = "DICTATION_SET";
        } else if ("GRAMMAR".equals(sectionCode)) {
            preferredType = "GRM-07".equalsIgnoreCase(ruleId) ? "PRACTICE_TEST" : "GRAMMAR_ARTICLE";
        } else if (sectionCode.startsWith("PART")) {
            preferredType = ("STR-06".equalsIgnoreCase(ruleId) || "STR-12".equalsIgnoreCase(ruleId))
                    ? "VIDEO_LECTURE"
                    : "PRACTICE_TEST";
        }

        if (preferredType != null) {
            for (ContentItem ci : secItems) {
                if (preferredType.equals(ci.getType())) return ci;
            }
            if ("GRAMMAR".equals(sectionCode) && "GRM-07".equalsIgnoreCase(ruleId)) {
                return null;
            }
        }
        return secItems.get(0);
    }

    public String buildTeacherJumpTo(String ruleId, ResolvedIssueTarget target) {
        if (target == null) {
            return courseId != null ? "/teacher/courses/" + courseId + "/content" : "/teacher/courses";
        }
        if (target.contentItemId() != null) {
            StringBuilder url = new StringBuilder("/teacher/content-items/").append(target.contentItemId());
            List<String> params = new ArrayList<>();
            if (ruleId != null && !ruleId.isBlank()) {
                params.add("focusRule=" + ruleId.trim());
            }
            if (target.anchorType() != null && target.anchorId() != null
                    && ("VOCAB_WORD".equals(target.anchorType())
                    || "QUESTION".equals(target.anchorType())
                    || "PASSAGE".equals(target.anchorType()))) {
                params.add("anchorType=" + target.anchorType());
                params.add("anchorId=" + target.anchorId());
            }
            if (!params.isEmpty()) {
                url.append("?").append(String.join("&", params));
            }
            return url.toString();
        }
        if ("COURSE".equals(target.anchorType())) {
            if ("STR-05".equalsIgnoreCase(ruleId)) {
                return "/teacher/courses/" + courseId + "/content";
            }
            return ruleId != null && !ruleId.isBlank()
                    ? "/teacher/courses/" + courseId + "/edit?focusRule=" + ruleId.trim()
                    : "/teacher/courses/" + courseId + "/edit";
        }
        if ("GROUP".equals(target.anchorType()) && target.anchorId() != null) {
            String sec = target.sectionCode() != null ? "section=" + target.sectionCode() + "&" : "";
            return "/teacher/courses/" + courseId + "/content?" + sec + "group=" + target.anchorId();
        }
        if (target.sectionCode() != null && !target.sectionCode().isBlank()) {
            return "/teacher/courses/" + courseId + "/content?section=" + target.sectionCode();
        }
        return "/teacher/courses/" + courseId + "/content";
    }
}