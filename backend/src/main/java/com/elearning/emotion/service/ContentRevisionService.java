package com.elearning.emotion.service;

import com.elearning.emotion.entity.ContentItem;
import com.elearning.emotion.entity.ContentItemRevision;
import com.elearning.emotion.entity.MediaAsset;
import com.elearning.emotion.entity.User;
import com.elearning.emotion.repository.ContentItemRepository;
import com.elearning.emotion.repository.ContentItemRevisionRepository;
import com.elearning.emotion.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.jsoup.Jsoup;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Objects;

/**
 * Lưu lịch sử phiên bản nội dung bài giảng video để kiểm duyệt viên so sánh bản cũ/mới
 * và phục vụ đo lại cảm xúc trên nhóm học viên mới sau chỉnh sửa.
 */
@Service
@RequiredArgsConstructor
public class ContentRevisionService {

    private final ContentItemRevisionRepository revisionRepository;
    private final ContentItemRepository contentItemRepository;
    private final UserRepository userRepository;

    @Transactional
    public ContentItemRevision ensureBaselineRevision(ContentItem item, String editorId) {
        if (item == null || item.getId() == null) return null;
        if (item.getCurrentRevisionId() != null) {
            return revisionRepository.findById(item.getCurrentRevisionId())
                    .orElseGet(() -> createRevision(item, null, null, null, editorId, "Phiên bản gốc", false));
        }
        return revisionRepository.findFirstByContentItemIdOrderByVersionNumberDesc(item.getId())
                .map(existing -> {
                    item.setCurrentRevisionId(existing.getId());
                    contentItemRepository.save(item);
                    return existing;
                })
                .orElseGet(() -> createRevision(item, null, null, null, editorId, "Phiên bản gốc", false));
    }

    @Transactional
    public ContentItemRevision snapshotBeforeUpdateIfMissing(
            ContentItem item, String oldTitle, MediaAsset oldMedia, String oldBodyHtml, String editorId) {
        if (item == null || item.getId() == null) return null;
        if (item.getCurrentRevisionId() != null) {
            return revisionRepository.findById(item.getCurrentRevisionId()).orElse(null);
        }
        return revisionRepository.findFirstByContentItemIdOrderByVersionNumberDesc(item.getId())
                .orElseGet(() -> createSnapshot(item, 1, oldTitle, oldMedia, oldBodyHtml, editorId, "Phiên bản gốc"));
    }

    @Transactional
    public ContentItemRevision recordUpdateRevision(
            ContentItem savedItem,
            String oldTitle,
            String oldMediaId,
            MediaAsset oldMedia,
            String oldBodyHtml,
            String editorId,
            String changeNote) {
        if (savedItem == null || !savedItem.isVideoLecture()) return null;

        String newMediaId = savedItem.getVideoMedia() != null ? savedItem.getVideoMedia().getId() : null;
        boolean mediaChanged = !Objects.equals(oldMediaId, newMediaId);
        boolean bodyChanged = !Objects.equals(normalizeText(oldBodyHtml), normalizeText(savedItem.getBodyHtml()));
        boolean titleChanged = !Objects.equals(normalizeText(oldTitle), normalizeText(savedItem.getTitle()));

        if (!mediaChanged && !bodyChanged && !titleChanged) {
            return null;
        }

        snapshotBeforeUpdateIfMissing(savedItem, oldTitle, oldMedia, oldBodyHtml, editorId);
        String resolvedNote = (changeNote != null && !changeNote.isBlank())
                ? changeNote
                : (mediaChanged ? "Thay thế video bài giảng" : "Cập nhật nội dung lý thuyết / bổ trợ");
        return createRevision(savedItem, savedItem.getTitle(), savedItem.getVideoMedia(), savedItem.getBodyHtml(), editorId, resolvedNote, true);
    }

    @Transactional(readOnly = true)
    public List<ContentItemRevision> getHistory(String contentItemId) {
        return revisionRepository.findByContentItemIdOrderByVersionNumberDesc(contentItemId);
    }

    public static String stripHtml(String html) {
        if (html == null || html.isBlank()) return "";
        return Jsoup.parse(html).text().trim();
    }

    private ContentItemRevision createRevision(
            ContentItem item, String title, MediaAsset media, String bodyHtml, String editorId, String changeNote, boolean alwaysBump) {
        int nextVersion = revisionRepository.findFirstByContentItemIdOrderByVersionNumberDesc(item.getId())
                .map(r -> r.getVersionNumber() + 1)
                .orElse(1);
        return createSnapshot(
                item,
                alwaysBump ? Math.max(nextVersion, 2) : nextVersion,
                title != null ? title : item.getTitle(),
                media != null ? media : item.getVideoMedia(),
                bodyHtml != null ? bodyHtml : item.getBodyHtml(),
                editorId,
                changeNote
        );
    }

    private ContentItemRevision createSnapshot(
            ContentItem item, int version, String title, MediaAsset media, String bodyHtml, String editorId, String changeNote) {
        User editor = (editorId != null && !editorId.isBlank()) ? userRepository.findById(editorId).orElse(null) : null;
        ContentItemRevision rev = revisionRepository.save(ContentItemRevision.builder()
                .contentItem(item)
                .versionNumber(version)
                .title(title != null ? title : item.getTitle())
                .videoMedia(media)
                .bodyHtml(bodyHtml)
                .changeNote(changeNote)
                .editedBy(editor)
                .build());
        item.setCurrentRevisionId(rev.getId());
        contentItemRepository.save(item);
        return rev;
    }

    private String normalizeText(String s) {
        return s == null ? "" : s.trim();
    }
}
