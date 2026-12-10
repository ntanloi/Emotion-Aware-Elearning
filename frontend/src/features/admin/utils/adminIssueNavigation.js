/**
 * Chuyển đổi một ModerationIssue sang đích xem cụ thể trong Admin Course Review Workspace.
 * Không bao giờ gửi courseId / mediaId / questionId / passageId / vocabWordId / sectionCode
 * thẳng sang /api/admin/content-items/:id/preview để tránh lỗi 400 Bad Request.
 */
export function buildPreviewOutlineIndexes(previewData) {
  const itemById = new Map()
  const itemsBySection = new Map()
  const firstItemByGroup = new Map()

  for (const sec of previewData?.sections || []) {
    const secCode = (sec?.sectionCode || '').toUpperCase()
    const collectItem = (item, groupId = null) => {
      if (!item?.id) return
      const key = String(item.id)
      itemById.set(key, item)
      if (secCode) {
        if (!itemsBySection.has(secCode)) itemsBySection.set(secCode, [])
        itemsBySection.get(secCode).push(item)
      }
      if (groupId && !firstItemByGroup.has(String(groupId))) {
        firstItemByGroup.set(String(groupId), item)
      }
    }

    for (const g of sec?.groups || []) {
      for (const item of g?.items || []) {
        collectItem(item, g.id)
      }
    }
    for (const item of sec?.ungroupedItems || []) {
      collectItem(item, null)
    }
  }

  return { itemById, itemsBySection, firstItemByGroup }
}

function pickSectionPreviewItem(items = [], ruleId = '') {
  if (!Array.isArray(items) || items.length === 0) return null
  const upperRule = (ruleId || '').toUpperCase()
  let preferredType = null
  if (upperRule === 'STR-06' || upperRule === 'STR-12') {
    preferredType = 'VIDEO_LECTURE'
  } else if (upperRule === 'STR-07' || upperRule === 'STR-13') {
    preferredType = 'PRACTICE_TEST'
  } else if (upperRule === 'STR-09' || upperRule.startsWith('VOC-')) {
    preferredType = 'VOCAB_SET'
  } else if (upperRule === 'STR-11' || upperRule.startsWith('DIC-')) {
    preferredType = 'DICTATION_SET'
  }
  if (preferredType) {
    const matched = items.find((it) => it.type === preferredType)
    if (matched) return matched
  }
  return items[0]
}

export function resolveAdminIssueTarget(issue, { courseId, previewData } = {}) {
  if (!issue) {
    return { action: 'UNAVAILABLE', emptyMessage: 'Không có thông tin cảnh báo để hiển thị.' }
  }

  const targetType = (issue.targetType || '').trim().toUpperCase()
  const anchorType = (issue.anchorType || '').trim().toUpperCase()
  const targetId = issue.targetId || issue.target_id || null
  const ruleId = issue.ruleId || issue.ruleCode || ''
  const message = issue.message || ''

  const { itemById, itemsBySection, firstItemByGroup } = buildPreviewOutlineIndexes(previewData)

  // 1. Lỗi thuộc thông tin chung khóa học (tên, mô tả, ảnh bìa, học phí, TXT-04, AI-08...)
  if (
    anchorType === 'COURSE' ||
    targetType === 'COURSE' ||
    (!issue.contentItemId && targetId && courseId && String(targetId) === String(courseId))
  ) {
    const isDescIssue = /mô tả|description|cam kết điểm/i.test(message) || ruleId === 'STR-02' || ruleId === 'TXT-04'
    return {
      action: 'COURSE',
      anchorType: 'COURSE',
      anchorId: isDescIssue ? 'course-description-box' : 'course-overview-banner',
      ruleId,
      label: 'Thông tin chung khóa học',
    }
  }

  // 2. Backend đã giải quyết sẵn contentItemId hoặc targetId chính là một ContentItem hợp lệ
  const resolvedContentItemId =
    issue.contentItemId ||
    (targetType === 'ITEM' && targetId ? String(targetId) : null) ||
    (targetId && itemById.has(String(targetId)) ? String(targetId) : null)

  if (resolvedContentItemId) {
    const outlineItem = itemById.get(String(resolvedContentItemId)) || {
      id: resolvedContentItemId,
      title: issue.targetTitle || ruleId || 'Bài học',
    }
    return {
      action: 'ITEM',
      contentItemId: String(resolvedContentItemId),
      itemSummary: outlineItem,
      anchorType: anchorType || targetType || 'ITEM',
      anchorId: issue.anchorId ? String(issue.anchorId) : (targetId ? String(targetId) : String(resolvedContentItemId)),
      ruleId,
      label: outlineItem.title || issue.targetTitle || 'Bài học',
    }
  }

  // 3. Nhóm hoạt động (GROUP) -> chọn bài học đầu tiên trong nhóm nếu có
  if (targetType === 'GROUP' && targetId) {
    const firstInGroup = firstItemByGroup.get(String(targetId))
    if (firstInGroup) {
      return {
        action: 'ITEM',
        contentItemId: String(firstInGroup.id),
        itemSummary: firstInGroup,
        anchorType: 'ITEM',
        anchorId: String(firstInGroup.id),
        ruleId,
        label: firstInGroup.title,
      }
    }
    return {
      action: 'UNAVAILABLE',
      emptyMessage: 'Nhóm hoạt động này hiện đang trống, chưa có bài học bên trong để xem.',
    }
  }

  // 4. Mục học (SECTION) -> chọn bài học đại diện phù hợp nhất trong mục đó
  if (targetType === 'SECTION' && targetId) {
    const secItems = itemsBySection.get(String(targetId).toUpperCase()) || []
    const chosen = pickSectionPreviewItem(secItems, ruleId)
    if (chosen) {
      return {
        action: 'ITEM',
        contentItemId: String(chosen.id),
        itemSummary: chosen,
        anchorType: 'ITEM',
        anchorId: String(chosen.id),
        ruleId,
        label: chosen.title,
      }
    }
    return {
      action: 'UNAVAILABLE',
      emptyMessage: `Mục ${targetId} hiện chưa có bài học để xem chi tiết.`,
    }
  }

  // 5. Fallback theo tên bài học được trích dẫn '...' trong thông báo (dữ liệu moderation cũ)
  const quoted = message.match(/'([^']+)'/g)
  if (quoted && itemById.size > 0) {
    const allItems = Array.from(itemById.values())
    for (const q of quoted) {
      const normalized = q.replace(/^'|'$/g, '').trim().toLowerCase()
      const matched = allItems.find((it) => it.title && it.title.trim().toLowerCase() === normalized)
      if (matched) {
        return {
          action: 'ITEM',
          contentItemId: String(matched.id),
          itemSummary: matched,
          anchorType: 'ITEM',
          anchorId: String(matched.id),
          ruleId,
          label: matched.title,
        }
      }
    }
  }

  // 6. Không gửi ID không phải bài học (MEDIA/QUESTION/PASSAGE/VOCAB_WORD cũ chưa map được) lên API preview
  return {
    action: 'UNAVAILABLE',
    emptyMessage:
      targetType === 'MEDIA' || targetType === 'QUESTION' || targetType === 'PASSAGE' || targetType === 'VOCAB_WORD'
        ? 'Cần phân tích lại (Re-audit) hoặc chọn trực tiếp bài học ở mục lục bên trái để xem nội dung chi tiết.'
        : 'Không xác định được vị trí bài học tương ứng cho cảnh báo này.',
  }
}

const EXPLANATION_FOCUS_RULES = new Set(['AI-03', 'CM-07', 'CM-08'])
const OPTIONS_FOCUS_RULES = new Set(['AI-01', 'AI-02', 'CM-01', 'CM-02', 'CM-03', 'CM-04', 'CM-11'])

/**
 * Xác định vùng con cần nhấn mạnh và ưu tiên cuộn tới bên trong một câu hỏi.
 */
export function resolveQuestionSubFocus(focusAnchor) {
  if (!focusAnchor || focusAnchor.type !== 'QUESTION') return null
  const rule = (focusAnchor.ruleId || '').trim().toUpperCase()
  const msg = focusAnchor.message || ''

  if (EXPLANATION_FOCUS_RULES.has(rule) || /lời giải thích|giải thích/i.test(msg)) {
    return 'EXPLANATION'
  }
  if (OPTIONS_FOCUS_RULES.has(rule) || /đáp án|phương án|lựa chọn/i.test(msg)) {
    return 'OPTIONS'
  }
  return null
}

/**
 * Chuẩn hóa nhãn (A/B/C/D) và nội dung phương án trả lời từ DTO backend (label/content)
 * hoặc dữ liệu cũ (optionLabel/optionText).
 */
export function normalizePreviewOption(opt) {
  if (!opt || typeof opt !== 'object') {
    return { label: '', content: '' }
  }
  const rawLabel = opt.label ?? opt.optionLabel ?? ''
  const rawContent = opt.content ?? opt.optionText ?? ''
  return {
    label: String(rawLabel).trim(),
    content: String(rawContent),
  }
}
