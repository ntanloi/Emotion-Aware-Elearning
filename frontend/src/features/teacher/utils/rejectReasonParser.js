export const REJECT_REASON_LABELS = {
  CONTENT_QUALITY: 'Chất lượng nội dung chưa đạt',
  FORMAT_ERROR: 'Sai định dạng chuẩn TOEIC',
  COPYRIGHT: 'Nghi vấn vi phạm bản quyền',
  UNSAFE_CONTENT: 'Nội dung không an toàn / từ ngữ nhạy cảm',
  MISLEADING_INFO: 'Tuyên bố sai lệch so với nội dung',
  INCOMPLETE: 'Chưa đủ nội dung hoặc bài tập tối thiểu',
  OTHER: 'Lý do khác',
}

export const RULE_NAMES = {
  // Cấu trúc & Thông tin chung
  'STR-01': 'Tiêu đề khóa học',
  'STR-02': 'Mô tả khóa học',
  'STR-03': 'Ảnh bìa khóa học',
  'STR-04': 'Học phí khóa học',
  'STR-05': 'Số lượng phần học tối thiểu',
  'STR-06': 'Video bài giảng bắt buộc',
  'STR-07': 'Số lượng câu hỏi tối thiểu',
  'STR-08': 'Cấu trúc nhóm hoạt động',
  'STR-09': 'Bộ từ vựng tối thiểu',
  'STR-10': 'Bài học ngữ pháp tối thiểu',
  'STR-11': 'Luyện nghe chép chính tả tối thiểu',
  'STR-12': 'Thời lượng video bài giảng',
  'STR-13': 'Số câu đề thi thử',
  'STR-14': 'Mục hoặc nhóm hoạt động trống',
  'STR-15': 'Định dạng phạm vi khóa học',
  'STR-17': 'Số lượng nội dung khuyến nghị',

  // Câu hỏi & Bài tập
  'CM-01': 'Số lượng đáp án đúng duy nhất',
  'CM-02': 'Thứ tự nhãn đáp án (A, B, C, D)',
  'CM-03': 'Nội dung đáp án lựa chọn',
  'CM-04': 'Nội dung các đáp án phân biệt',
  'CM-05': 'Phân bố đáp án đúng',
  'CM-06': 'Độ dài thiên vị của đáp án',
  'CM-07': 'Lời giải thích câu hỏi',
  'CM-08': 'Tính nhất quán của lời giải thích',
  'CM-09': 'Trùng lặp câu hỏi trong bài tập',
  'CM-10': 'Nội dung đề bài câu hỏi',
  'CM-11': 'Cụm từ bị cấm trong đáp án',

  // Câu hỏi & Bài tập TOEIC theo từng Part
  'P1-01': 'Chuẩn câu hỏi Part 1 (Mô tả tranh)',
  'P2-01': 'Chuẩn câu hỏi Part 2 (Hỏi - Đáp)',
  'P3-01': 'Chuẩn bài hội thoại Part 3',
  'P4-01': 'Chuẩn bài nói ngắn Part 4',
  'P5-01': 'Chuẩn hoàn thành câu Part 5',
  'P6-01': 'Chuẩn điền đoạn văn Part 6',
  'P7-01': 'Chuẩn đọc hiểu Part 7',
  'X-01': 'Phân loại nhầm Part TOEIC',

  // AI Kiểm duyệt ngữ nghĩa & chất lượng
  'AI-01': 'Kiểm tra đáp án đúng (AI)',
  'AI-02': 'Độ rõ ràng / tránh mơ hồ câu hỏi',
  'AI-03': 'Chất lượng lời giải thích (AI)',
  'AI-04': 'Khớp chủ điểm ngữ pháp (AI)',
  'AI-05': 'Độ chính xác nghĩa từ vựng',
  'AI-06': 'An toàn & ngữ cảnh nội dung',
  'AI-07': 'Phù hợp phong cách đề TOEIC',
  'AI-08': 'Kiểm tra cam kết & tuyên bố khóa học',

  // Trùng lặp
  'DUP-01': 'Trùng lặp câu hỏi trong đề thi',
  'DUP-02': 'Trùng lặp bài tập với khóa học khác',
  'DUP-03': 'Trùng lặp tiêu đề khóa học',
  'DUP-04': 'Trùng lặp câu hỏi giữa các bài',
  'DUP-05': 'Trùng lặp nội dung bài học',

  // Văn bản & An toàn
  'TXT-01': 'Thông tin liên hệ cá nhân',
  'TXT-02': 'Ngôn từ nhạy cảm / không phù hợp',
  'TXT-03': 'Quảng cáo sai lệch',
  'TXT-04': 'Cam kết điểm số sai quy định',
  'TXT-05': 'Nội dung giữ chỗ (Placeholder/Lorem)',
  'TXT-06': 'Định dạng văn bản quá mức',
  'TXT-07': 'Tiếng Việt không dấu',
  'TXT-09': 'Mã HTML độc hại',
  'TXT-10': 'Đánh dấu bản quyền bên thứ ba',
  'TXT-11': 'Lỗi chính tả / ngữ pháp',

  // Từ vựng
  'VOC-01': 'Định dạng từ vựng',
  'VOC-02': 'Từ loại (Part of Speech)',
  'VOC-03': 'Nghĩa tiếng Việt',
  'VOC-04': 'Phiên âm IPA',
  'VOC-05': 'Câu ví dụ tiếng Anh',
  'VOC-06': 'Từ vựng xuất hiện trong ví dụ',
  'VOC-07': 'Độ dài câu ví dụ',
  'VOC-08': 'Từ vựng trong từ điển',
  'VOC-09': 'Khớp từ loại trong ngữ cảnh',
  'VOC-10': 'Trùng lặp từ vựng trong bộ từ',
  'VOC-11': 'Trùng lặp từ vựng trong khóa học',
  'VOC-12': 'Âm thanh phát âm từ vựng',
  'VOC-13': 'Khớp phiên âm IPA với từ điển',
  'VOC-14': 'Tần suất sử dụng từ vựng',
  'VOC-15': 'Số lượng từ trong bộ từ vựng',

  // Ngữ pháp
  'GRM-01': 'Mã chủ điểm ngữ pháp',
  'GRM-02': 'Độ dài bài học ngữ pháp',
  'GRM-03': 'Cấu trúc bài ngữ pháp',
  'GRM-04': 'Số lượng ví dụ ngữ pháp',
  'GRM-05': 'Ví dụ minh họa ngữ pháp',
  'GRM-06': 'Từ khóa chủ điểm ngữ pháp',
  'GRM-07': 'Bài tập củng cố ngữ pháp',
  'GRM-08': 'Phạm vi chủ điểm ngữ pháp',
  'GRM-10': 'Trùng lặp bài học ngữ pháp',

  // Media & Video
  'MED-01': 'Chất lượng âm thanh (Audio)',
  'MED-02': 'Chất lượng hình ảnh',
  'MED-03': 'Chất lượng video bài giảng',
  'MED-04': 'Trùng lặp file media',
  'MED-05': 'Thời lượng audio luyện nghe',

  // Chính tả
  'DIC-01': 'File âm thanh bài chính tả',
  'DIC-02': 'Độ dài câu chép chính tả',
  'DIC-03': 'Văn bản tiếng Anh chính tả',
  'DIC-04': 'Ngữ pháp câu chính tả',
}

/**
 * Phân tích chuỗi rejectReason thô từ cơ sở dữ liệu thành cấu trúc dữ liệu rõ ràng.
 * Định dạng chuẩn backend:
 *   [REASON_CODE] note
 *
 *   Các vấn đề cần chỉnh sửa trước khi gửi duyệt lại:
 *   - [RULE_ID] message (Yêu cầu: admin note)
 */
export function parseRejectReason(rawText) {
  if (!rawText || typeof rawText !== 'string') {
    return {
      reasonCode: null,
      reasonLabel: null,
      adminNote: '',
      issues: [],
      raw: '',
    }
  }

  let text = rawText.trim()
  let reasonCode = null
  let reasonLabel = null

  // 1. Tách [REASON_CODE] ở đầu
  const codeMatch = text.match(/^\[([A-Z_]+)\]\s*/)
  if (codeMatch) {
    reasonCode = codeMatch[1]
    reasonLabel = REJECT_REASON_LABELS[reasonCode] || reasonCode
    text = text.slice(codeMatch[0].length).trim()
  }

  // 2. Tách phần lời nhắn admin và danh sách các lỗi
  const splitMarker = 'Các vấn đề cần chỉnh sửa trước khi gửi duyệt lại:'
  let adminNote = ''
  let issuesPart = ''

  if (text.includes(splitMarker)) {
    const parts = text.split(splitMarker)
    adminNote = parts[0].trim()
    issuesPart = parts[1].trim()
  } else if (text.includes('\n- [')) {
    const firstDash = text.indexOf('\n- [')
    adminNote = text.slice(0, firstDash).trim()
    issuesPart = text.slice(firstDash).trim()
  } else if (text.includes('- [')) {
    const firstDash = text.indexOf('- [')
    adminNote = text.slice(0, firstDash).trim()
    issuesPart = text.slice(firstDash).trim()
  } else {
    adminNote = text
  }

  // 3. Bóc tách từng mục lỗi
  const issues = []
  if (issuesPart) {
    const lines = issuesPart.split('\n')
    for (const rawLine of lines) {
      const line = rawLine.trim()
      if (!line.startsWith('- [')) continue

      // Regex: - [RULE_ID] message (Yêu cầu: requirement)
      const match = line.match(/^-\s*\[([A-Z0-9_-]+)\]\s*(.*?)(?:\s*\((?:Yêu cầu|Yêu cầu sửa đổi):\s*(.*?)\))?$/)
      if (match) {
        const ruleId = match[1]
        const message = match[2]?.trim() || ''
        const adminRequirement = match[3]?.trim() || null
        const ruleName = RULE_NAMES[ruleId] || ruleId

        issues.push({
          ruleId,
          ruleName,
          message,
          adminRequirement,
        })
      } else {
        issues.push({
          ruleId: 'CHỈNH SỬA',
          ruleName: 'Nội dung cần sửa',
          message: line.replace(/^-\s*/, ''),
          adminRequirement: null,
        })
      }
    }
  }

  return {
    reasonCode,
    reasonLabel,
    adminNote,
    issues,
    raw: rawText,
  }
}

const SUB_ITEM_ANCHOR_TYPES = new Set(['VOCAB_WORD', 'QUESTION', 'PASSAGE'])

const COURSE_FIELD_LABELS = {
  title: 'Tên khóa học',
  description: 'Mô tả khóa học',
  cover: 'Ảnh bìa khóa học',
  price: 'Học phí khóa học',
  profile: 'Định dạng khóa học',
}

function formatSubTargetLabel(issue, matchedItem = null) {
  if (issue?.anchorLabel && String(issue.anchorLabel).trim()) {
    return String(issue.anchorLabel).trim()
  }

  const focusWord = extractFocusWord(issue)
  if (focusWord) {
    return `Từ: "${focusWord}"`
  }

  const upperAnchor = (issue?.anchorType || issue?.targetType || '').trim().toUpperCase()
  const upperRule = (issue?.ruleId || '').trim().toUpperCase()
  const itemType = (matchedItem?.type || '').toUpperCase()
  const msg = issue?.message || ''

  if (upperAnchor === 'QUESTION') return 'Câu hỏi cần sửa'
  if (upperAnchor === 'PASSAGE') return 'Đoạn văn cần sửa'
  if (upperAnchor === 'VOCAB_WORD') return 'Từ vựng cần sửa'

  if (
    ['STR-06', 'STR-12', 'MED-03', 'MED-04'].includes(upperRule) ||
    (itemType === 'VIDEO_LECTURE' && /video|thời lượng/i.test(msg))
  ) {
    return 'Video bài giảng'
  }
  if (upperRule === 'VOC-15') return 'Số lượng từ vựng'
  if (['STR-07', 'STR-13', 'CM-05', 'CM-06', 'CM-07'].includes(upperRule)) return 'Bộ câu hỏi'
  if (upperRule === 'STR-11') return 'Bộ câu chính tả'
  if (
    itemType === 'GRAMMAR_ARTICLE' ||
    itemType === 'VIDEO_LECTURE' ||
    ['STR-10', 'AI-04', 'AI-06', 'DUP-05'].includes(upperRule) ||
    upperRule.startsWith('GRM-') ||
    upperRule.startsWith('TXT-')
  ) {
    return 'Nội dung lý thuyết'
  }
  return null
}

function formatItemJumpLabel(title, subLabel) {
  if (title && subLabel) return `Sửa bài: "${title}" / ${subLabel}`
  if (title) return `Sửa bài: "${title}"`
  if (subLabel) return `Sửa bài / ${subLabel}`
  return 'Đến bài học cần sửa'
}

export function extractCourseFocusField(ruleId = '', message = '') {
  const upperRule = (ruleId || '').toUpperCase()
  const msg = message || ''
  if (upperRule === 'STR-01' || upperRule === 'DUP-03' || /tiêu đề khóa học/i.test(msg)) {
    return 'title'
  }
  if (
    upperRule === 'STR-02' ||
    upperRule === 'TXT-04' ||
    upperRule === 'TXT-06' ||
    upperRule === 'TXT-07' ||
    upperRule === 'AI-08' ||
    /mô tả|cam kết|lộ đề/i.test(msg)
  ) {
    return 'description'
  }
  if (upperRule === 'STR-03' || /ảnh bìa|cover/i.test(msg)) {
    return 'cover'
  }
  if (upperRule === 'STR-04' || /học phí|giá tiền|giá bán/i.test(msg)) {
    return 'price'
  }
  if (upperRule === 'STR-15' || /phạm vi|định dạng|profile|chuyên đề|toàn diện/i.test(msg)) {
    return 'profile'
  }
  if (/tiêu đề/i.test(msg)) {
    return 'title'
  }
  return null
}

function extractFocusWord(issue) {
  const ruleId = (issue?.ruleId || '').toUpperCase()
  const msg = issue?.message || ''
  if (!ruleId.startsWith('VOC-') && ruleId !== 'AI-05' && !/từ vựng/i.test(msg)) {
    return null
  }
  const explicit = msg.match(/(?:từ vựng|cho từ|của từ|từ)\s+'([^']+)'/i)
  if (explicit?.[1]) return explicit[1].trim()
  const allQuoted = [...msg.matchAll(/'([^']+)'/g)].map((m) => m[1].trim()).filter(Boolean)
  if (allQuoted.length > 0) {
    return allQuoted[allQuoted.length - 1]
  }
  return null
}

function buildTeacherItemJumpUrl(itemId, issue, fallbackRuleId = null) {
  const params = new URLSearchParams()
  const ruleId = issue?.ruleId || fallbackRuleId
  if (ruleId) params.set('focusRule', ruleId)

  const anchorType = (issue?.anchorType || issue?.targetType || '').trim().toUpperCase()
  const anchorId = issue?.anchorId || (SUB_ITEM_ANCHOR_TYPES.has(anchorType) ? issue?.targetId : null)
  if (SUB_ITEM_ANCHOR_TYPES.has(anchorType) && anchorId) {
    params.set('anchorType', anchorType)
    params.set('anchorId', String(anchorId))
  } else {
    const focusWord = extractFocusWord(issue)
    if (focusWord) {
      params.set('focusWord', focusWord)
    }
  }

  const query = params.toString()
  return `/teacher/content-items/${encodeURIComponent(itemId)}${query ? `?${query}` : ''}`
}

/**
 * Xác định vị trí cần sửa (jumpTo) và nhãn mô tả đích đến cho từng lỗi
 * @param {Object} issue Đối tượng lỗi ({ ruleId, message, targetType, targetId, contentItemId, anchorType, anchorId, sectionCode, targetTitle })
 * @param {string} courseId ID của khóa học
 * @param {Array} contentItems Danh sách tất cả hoạt động/bài học trong khóa học
 * @returns {{ jumpTo: string, jumpLabel: string, targetType: string, targetTitle?: string, anchorType?: string, anchorId?: string }}
 */
export function resolveIssueJumpTarget(issue, courseId, contentItems = []) {
  if (!courseId) return { jumpTo: '/teacher/courses', jumpLabel: 'Quay lại danh sách khóa học', targetType: 'COURSE' }
  if (!issue) return { jumpTo: `/teacher/courses/${courseId}/content`, jumpLabel: 'Đến nội dung khóa học', targetType: 'COURSE' }

  const message = issue.message || ''
  const upperTargetType = (issue.targetType || '').trim().toUpperCase()
  const upperAnchorType = (issue.anchorType || '').trim().toUpperCase()
  const upperRule = (issue.ruleId || '').trim().toUpperCase()

  // 1. Backend đã giải quyết sẵn contentItemId (từ VOCAB_WORD, QUESTION, PASSAGE, MEDIA, ITEM, GROUP, SECTION)
  if (issue.contentItemId) {
    const matched = contentItems.find((it) => it.id === issue.contentItemId)
    const title = matched?.title || issue.targetTitle
    const subLabel = formatSubTargetLabel(issue, matched)
    const resolvedAnchorType = SUB_ITEM_ANCHOR_TYPES.has(upperAnchorType)
      ? upperAnchorType
      : SUB_ITEM_ANCHOR_TYPES.has(upperTargetType)
      ? upperTargetType
      : upperAnchorType || upperTargetType || 'ITEM'
    const resolvedAnchorId = issue.anchorId || (SUB_ITEM_ANCHOR_TYPES.has(resolvedAnchorType) ? issue.targetId : null)
    return {
      jumpTo: buildTeacherItemJumpUrl(issue.contentItemId, issue),
      jumpLabel: formatItemJumpLabel(title, subLabel),
      targetType: 'ITEM',
      targetTitle: title,
      anchorType: resolvedAnchorType,
      anchorId: resolvedAnchorId ? String(resolvedAnchorId) : null,
      anchorLabel: subLabel,
    }
  }

  // 2. Nếu issue có targetId thuộc loại ITEM
  if (issue.targetId && upperTargetType === 'ITEM') {
    const item = contentItems.find((it) => it.id === issue.targetId)
    const title = item?.title || issue.targetTitle
    const subLabel = formatSubTargetLabel(issue, item)
    return {
      jumpTo: buildTeacherItemJumpUrl(issue.targetId, issue),
      jumpLabel: formatItemJumpLabel(title, subLabel),
      targetType: 'ITEM',
      targetTitle: title,
      anchorType: 'ITEM',
      anchorId: String(issue.targetId),
      anchorLabel: subLabel,
    }
  }

  // 3. Lỗi thuộc nhóm hoạt động (GROUP) -> cuộn tới đúng nhóm trong section tương ứng
  if (upperTargetType === 'GROUP' && issue.targetId) {
    const matchedInGroup = contentItems.find((it) => it.groupId === issue.targetId && it.sectionCode)
    const secCode = issue.sectionCode || matchedInGroup?.sectionCode || resolveBlockerSectionCode(issue, contentItems)
    const params = new URLSearchParams()
    if (secCode) params.set('section', secCode.toUpperCase())
    params.set('group', String(issue.targetId))
    const groupText = issue.anchorLabel || (issue.targetTitle ? `Nhóm: "${issue.targetTitle}"` : 'Nhóm hoạt động')
    return {
      jumpTo: `/teacher/courses/${courseId}/content?${params.toString()}`,
      jumpLabel: secCode ? `Mục ${secCode.toUpperCase()} / ${groupText}` : `Đến ${groupText.toLowerCase()}`,
      targetType: 'GROUP',
      anchorType: 'GROUP',
      anchorId: String(issue.targetId),
    }
  }

  // 4. Tìm tên bài học/bài tập được trích dẫn trong dấu nháy đơn '...'
  const quotedMatches = message.match(/'([^']+)'/g)
  if (quotedMatches && quotedMatches.length > 0) {
    const quotedTitles = quotedMatches.map((m) => m.replace(/^'|'$/g, '').trim())

    for (const title of quotedTitles) {
      const matched = contentItems.find(
        (it) => it.title && it.title.trim().toLowerCase() === title.toLowerCase()
      )
      if (matched) {
        const subLabel = formatSubTargetLabel(issue, matched)
        return {
          jumpTo: buildTeacherItemJumpUrl(matched.id, issue),
          jumpLabel: formatItemJumpLabel(matched.title, subLabel),
          targetType: 'ITEM',
          targetTitle: matched.title,
          anchorLabel: subLabel,
        }
      }
    }
  }

  // 5. Nếu là lỗi cấp khóa học hoặc các luật liên quan đến cài đặt/thông tin chung của khóa học
  const courseConfigRules = ['STR-01', 'STR-02', 'STR-03', 'STR-04', 'STR-15', 'TXT-04', 'TXT-06', 'TXT-07', 'AI-08', 'DUP-03']
  if (upperRule === 'STR-05') {
    return {
      jumpTo: `/teacher/courses/${courseId}/content`,
      jumpLabel: 'Thêm nội dung khóa học',
      targetType: 'CONTENT_PAGE',
    }
  }
  const isNotSubItemIssue =
    !SUB_ITEM_ANCHOR_TYPES.has(upperTargetType) &&
    !upperRule.startsWith('VOC-') &&
    !upperRule.startsWith('DIC-') &&
    !upperRule.startsWith('GRM-') &&
    !upperRule.startsWith('CM-') &&
    !/^P[1-7](?:-|$)/.test(upperRule)
  if (
    upperTargetType === 'COURSE' ||
    upperAnchorType === 'COURSE' ||
    courseConfigRules.includes(upperRule) ||
    (isNotSubItemIssue && /tiêu đề khóa học|mô tả khóa học|ảnh bìa|học phí|giá tiền|phạm vi khóa học|chuyên đề|toàn diện|profile/i.test(message))
  ) {
    const focusField = extractCourseFocusField(upperRule, message)
    const params = new URLSearchParams()
    if (issue.ruleId) params.set('focusRule', issue.ruleId)
    if (focusField) params.set('focusField', focusField)
    const q = params.toString()
    const fieldLabel = issue.anchorLabel || (focusField ? COURSE_FIELD_LABELS[focusField] : null)
    return {
      jumpTo: `/teacher/courses/${courseId}/edit${q ? `?${q}` : ''}`,
      jumpLabel: fieldLabel ? `Cài đặt khóa học / ${fieldLabel}` : 'Cài đặt khóa học',
      targetType: 'COURSE_SETTINGS',
      anchorLabel: fieldLabel,
    }
  }

  // 6. Nếu là các luật liên quan đến một mục/section cụ thể (ưu tiên trỏ thẳng vào bài học cụ thể nếu có)
  const inferredSection = resolveBlockerSectionCode(issue, contentItems)
  if (inferredSection) {
    const itemTarget = resolveSectionItemTarget(inferredSection, issue, contentItems)
    if (itemTarget) return itemTarget
  }

  const sectionCodes = ['PART1', 'PART2', 'PART3', 'PART4', 'PART5', 'PART6', 'PART7', 'VOCAB', 'GRAMMAR', 'DICTATION']
  for (const code of sectionCodes) {
    if (message.toUpperCase().includes(code)) {
      return {
        jumpTo: `/teacher/courses/${courseId}/content?section=${code}`,
        jumpLabel: `Đến mục: ${code}`,
        targetType: 'SECTION',
      }
    }
  }

  if (/từ vựng/i.test(message) || upperRule.startsWith('VOC-')) {
    return {
      jumpTo: `/teacher/courses/${courseId}/content?section=VOCAB`,
      jumpLabel: 'Đến mục Từ vựng',
      targetType: 'SECTION',
    }
  }

  if (/ngữ pháp/i.test(message) || upperRule.startsWith('GRM-')) {
    return {
      jumpTo: `/teacher/courses/${courseId}/content?section=GRAMMAR`,
      jumpLabel: 'Đến mục Ngữ pháp',
      targetType: 'SECTION',
    }
  }

  if (/chính tả/i.test(message) || upperRule.startsWith('DIC-')) {
    return {
      jumpTo: `/teacher/courses/${courseId}/content?section=DICTATION`,
      jumpLabel: 'Đến mục Chính tả',
      targetType: 'SECTION',
    }
  }

  // 7. Mặc định: Chuyển vào trang quản lý nội dung của khóa học
  return {
    jumpTo: `/teacher/courses/${courseId}/content`,
    jumpLabel: 'Xem nội dung khóa học',
    targetType: 'CONTENT_PAGE',
  }
}

/**
 * Tìm bài học cụ thể bên trong một section (VOCAB_SET, GRAMMAR_ARTICLE, PRACTICE_TEST, VIDEO_LECTURE, DICTATION_SET)
 * phù hợp với luật kiểm duyệt hoặc tiêu chí đang cần sửa.
 */
function resolveSectionItemTarget(sectionCode, issue, contentItems = []) {
  if (!sectionCode || !issue || !Array.isArray(contentItems) || contentItems.length === 0) {
    return null
  }
  const upperSec = sectionCode.toUpperCase()
  const ruleId = (issue.ruleId || '').toUpperCase()
  const reqKey = issue.reqKey || ''
  const msg = issue.message || ''

  let targetType = null
  if (
    upperSec === 'VOCAB' &&
    (ruleId === 'STR-09' || ruleId.startsWith('VOC-') || ruleId === 'AI-05' || reqKey === 'minWords' || /từ vựng|bộ từ|số từ|phiên âm/i.test(msg))
  ) {
    targetType = 'VOCAB_SET'
  } else if (
    upperSec === 'GRAMMAR' &&
    ruleId === 'GRM-07'
  ) {
    targetType = 'PRACTICE_TEST'
  } else if (
    upperSec === 'GRAMMAR' &&
    (ruleId === 'STR-10' || ruleId === 'AI-04' || ruleId.startsWith('GRM-') || reqKey === 'minTopics' || /ngữ pháp|chủ điểm/i.test(msg))
  ) {
    targetType = 'GRAMMAR_ARTICLE'
  } else if (
    upperSec.startsWith('PART') &&
    (ruleId === 'STR-07' || ruleId === 'STR-13' || ruleId === 'X-01' || ruleId.startsWith('CM-') || ruleId === 'DUP-02' || /^P\d+/.test(ruleId) || /^AI-0[1237]$/.test(ruleId) || reqKey === 'minQuestions' || /câu hỏi|đoạn văn|đáp án/i.test(msg))
  ) {
    targetType = 'PRACTICE_TEST'
  } else if (
    upperSec.startsWith('PART') &&
    (ruleId === 'STR-06' || ruleId === 'STR-12' || ruleId === 'MED-03' || ruleId.startsWith('MED-') || reqKey === 'video' || /video/i.test(msg))
  ) {
    targetType = 'VIDEO_LECTURE'
  } else if (
    upperSec === 'DICTATION' &&
    (ruleId === 'STR-11' || ruleId.startsWith('DIC-') || reqKey === 'minSentences' || /chính tả|câu nghe/i.test(msg))
  ) {
    targetType = 'DICTATION_SET'
  }

  if (!targetType) return null

  const candidates = contentItems.filter(
    (it) => (it?.sectionCode || '').toUpperCase() === upperSec && it?.type === targetType
  )
  if (candidates.length === 0) return null

  let chosen = candidates[0]
  if (targetType === 'VIDEO_LECTURE') {
    const missingMedia = candidates.find((it) => !it.videoUrl)
    if (missingMedia) chosen = missingMedia
  }

  const resolvedRule =
    issue.ruleId ||
    (targetType === 'VOCAB_SET'
      ? 'STR-09'
      : targetType === 'PRACTICE_TEST'
      ? 'STR-07'
      : targetType === 'GRAMMAR_ARTICLE'
      ? 'STR-10'
      : targetType === 'DICTATION_SET'
      ? 'STR-11'
      : targetType === 'VIDEO_LECTURE'
      ? 'STR-12'
      : '')

  const subLabel = formatSubTargetLabel(issue, chosen)
  return {
    jumpTo: buildTeacherItemJumpUrl(chosen.id, issue, resolvedRule),
    jumpLabel: formatItemJumpLabel(chosen.title, subLabel),
    targetType: 'ITEM',
    targetTitle: chosen.title,
    anchorLabel: subLabel,
  }
}

/**
 * Chuẩn hóa đích điều hướng cho các nút "Sửa ngay" / điều kiện trong modal Kiểm tra gửi duyệt.
 * Chuyển các link cũ dạng `/content?item=<id>` hoặc mục tiêu theo ID/tên bài học
 * sang trang soạn bài trực tiếp `/teacher/content-items/<id>`.
 */
export function resolveReadinessJumpTarget(url, issue, courseId, contentItems = []) {
  const rawUrl = typeof url === 'string' ? url.trim().replace('/curriculum', '/content') : ''
  const ruleQuery = issue?.ruleId ? `?focusRule=${encodeURIComponent(issue.ruleId)}` : ''

  if (rawUrl) {
    const [pathPart, queryPart = ''] = rawUrl.split('?')
    const params = new URLSearchParams(queryPart)

    // 1. Link trực tiếp tới trang soạn bài học (/teacher/content-items/:id)
    const directItemMatch = pathPart.match(/^\/teacher\/content-items\/([^/?#]+)$/)
    if (directItemMatch) {
      const itemId = directItemMatch[1]
      const matched = contentItems.find((it) => it.id === itemId)
      if (!params.get('focusRule') && issue?.ruleId) {
        params.set('focusRule', issue.ruleId)
      }
      const nextQuery = params.toString()
      return {
        jumpTo: `${pathPart}${nextQuery ? `?${nextQuery}` : ''}`,
        jumpLabel: matched ? `Sửa bài: "${matched.title}"` : 'Đến bài học cần sửa',
        targetType: 'ITEM',
        targetTitle: matched?.title,
      }
    }

    // 2. Link cũ dạng /teacher/courses/:courseId/content?item=<itemId> -> chuyển thẳng tới editor của bài học đó
    const itemParam = params.get('item')
    if (itemParam) {
      const matched = contentItems.find((it) => it.id === itemParam)
      return {
        jumpTo: `/teacher/content-items/${encodeURIComponent(itemParam)}${ruleQuery}`,
        jumpLabel: matched ? `Sửa bài: "${matched.title}"` : 'Đến bài học cần sửa',
        targetType: 'ITEM',
        targetTitle: matched?.title,
      }
    }

    // 3. Link trỏ tới nhóm hoạt động ?group=<groupId> nhưng thiếu section -> tự điền section nếu tìm thấy
    const groupParam = params.get('group')
    if (groupParam) {
      if (!params.get('section')) {
        const matched = contentItems.find((it) => it.groupId === groupParam && it.sectionCode)
        if (matched) {
          params.set('section', matched.sectionCode)
        }
      }
      const nextQuery = params.toString()
      return {
        jumpTo: `${pathPart}${nextQuery ? `?${nextQuery}` : ''}`,
        jumpLabel: 'Đến nhóm hoạt động cần sửa',
        targetType: 'GROUP',
      }
    }

    // 4. Link cài đặt khóa học (/edit)
    if (pathPart.endsWith('/edit')) {
      return {
        jumpTo: rawUrl,
        jumpLabel: 'Cài đặt khóa học',
        targetType: 'COURSE_SETTINGS',
      }
    }

    // 5. Link đã có ?section=... cụ thể: nếu trỏ tới lỗi câu hỏi/từ vựng/video/chính tả của một bài học -> nâng cấp thẳng tới trang bài học đó
    const sectionParam = params.get('section')
    if (sectionParam) {
      const itemTarget = resolveSectionItemTarget(sectionParam, issue, contentItems)
      if (itemTarget) {
        return itemTarget
      }
      return {
        jumpTo: rawUrl,
        jumpLabel: `Đến mục: ${sectionParam}`,
        targetType: 'SECTION',
      }
    }
  }

  // 6. Fallback khi chưa có url hoặc url chung /content không có tham số: dò theo targetId / tên bài học trong message
  return resolveIssueJumpTarget(issue, courseId, contentItems)
}

/**
 * Xác định đích điều hướng cho nút "Tiếp tục soạn" trên thẻ Section bị BLOCKED:
 * - Nếu section chỉ vướng đúng 1 bài học cụ thể (qua requirement chưa đạt hoặc blocker thuộc section),
 *   trỏ thẳng vào bài học đó.
 * - Ngược lại, trỏ vào tab section tương ứng để giảng viên xem tổng quan toàn mục.
 */
export function resolveSectionContinueTarget(section, blockers = [], courseId, contentItems = []) {
  const secCode = section?.code
  const fallbackUrl = `/teacher/courses/${courseId}/content?section=${secCode}`

  const unmetItemTargets = (section?.requirements || [])
    .filter((r) => !r.met && r.jumpTo)
    .map((r) =>
      resolveReadinessJumpTarget(
        r.jumpTo,
        { targetType: 'SECTION', targetId: secCode, reqKey: r.key, message: r.label },
        courseId,
        contentItems
      )
    )
    .filter((t) => t?.targetType === 'ITEM' && t?.jumpTo)

  const uniqueUnmetUrls = [...new Set(unmetItemTargets.map((t) => t.jumpTo))]
  if (uniqueUnmetUrls.length === 1 && (section?.requirements || []).filter((r) => !r.met).length === 1) {
    return unmetItemTargets[0]
  }

  if ((section?.requirements || []).every((r) => r.met)) {
    const itemById = new Map(contentItems.map((it) => [it.id, it]))
    const sectionBlockerTargets = (blockers || [])
      .map((b) => resolveReadinessJumpTarget(b.jumpTo, b, courseId, contentItems))
      .filter((t) => {
        if (!t?.jumpTo || t.targetType !== 'ITEM') return false
        const match = t.jumpTo.match(/^\/teacher\/content-items\/([^/?#]+)/)
        const item = match ? itemById.get(match[1]) : null
        return item && item.sectionCode === secCode
      })
    const uniqueBlockerUrls = [...new Set(sectionBlockerTargets.map((t) => t.jumpTo))]
    if (uniqueBlockerUrls.length === 1) {
      return sectionBlockerTargets[0]
    }
  }

  return {
    jumpTo: fallbackUrl,
    jumpLabel: `Tiếp tục soạn mục ${secCode}`,
    targetType: 'SECTION',
  }
}

const KNOWN_STANDARD_CODES = new Set([
  'VOCAB',
  'GRAMMAR',
  'PART1',
  'PART2',
  'PART3',
  'PART4',
  'PART5',
  'PART6',
  'PART7',
  'DICTATION',
])

/**
 * Xác định mã section (VOCAB, GRAMMAR, PART1..PART7, DICTATION) mà blocker thuộc về.
 * Trả về null nếu là lỗi chung cấp khóa học (STR-01..STR-05...).
 */
export function resolveBlockerSectionCode(blocker, contentItems = []) {
  if (!blocker) return null

  const targetType = (blocker.targetType || '').toUpperCase()
  const targetId = blocker.targetId || ''

  // 0. Backend đã cung cấp sẵn sectionCode hoặc contentItemId
  if (blocker.sectionCode) {
    return String(blocker.sectionCode).toUpperCase()
  }
  if (blocker.contentItemId) {
    const matched = contentItems.find((it) => it.id === blocker.contentItemId && it.sectionCode)
    if (matched) return matched.sectionCode.toUpperCase()
  }

  // 1. Blocker gắn trực tiếp vào SECTION chuẩn
  if (targetType === 'SECTION' && targetId) {
    return targetId.toUpperCase()
  }

  // 2. Blocker có tham số section=... hoặc item=... trong jumpTo
  const rawJump = typeof blocker.jumpTo === 'string' ? blocker.jumpTo : ''
  if (rawJump.includes('?')) {
    const [pathPart, queryPart = ''] = rawJump.split('?')
    const params = new URLSearchParams(queryPart)
    const secParam = params.get('section')
    if (secParam) return secParam.toUpperCase()

    const itemParam = params.get('item')
    if (itemParam) {
      const matched = contentItems.find((it) => it.id === itemParam && it.sectionCode)
      if (matched) return matched.sectionCode.toUpperCase()
    }

    const groupParam = params.get('group')
    if (groupParam) {
      const matched = contentItems.find((it) => it.groupId === groupParam && it.sectionCode)
      if (matched) return matched.sectionCode.toUpperCase()
    }

    const directItemMatch = pathPart.match(/^\/teacher\/content-items\/([^/?#]+)$/)
    if (directItemMatch) {
      const matched = contentItems.find((it) => it.id === directItemMatch[1] && it.sectionCode)
      if (matched) return matched.sectionCode.toUpperCase()
    }
  } else {
    const directItemMatch = rawJump.match(/^\/teacher\/content-items\/([^/?#]+)$/)
    if (directItemMatch) {
      const matched = contentItems.find((it) => it.id === directItemMatch[1] && it.sectionCode)
      if (matched) return matched.sectionCode.toUpperCase()
    }
  }

  // 3. Blocker cấp ITEM có targetId khớp contentItems
  if (targetType === 'ITEM' && targetId) {
    const matched = contentItems.find((it) => it.id === targetId && it.sectionCode)
    if (matched) return matched.sectionCode.toUpperCase()
  }

  // 4. Suy luận theo tên bài học trong nháy đơn '...' hoặc tên mục trong message
  const msg = blocker.message || ''
  const quoted = msg.match(/'([^']+)'/g)
  if (quoted) {
    for (const q of quoted) {
      const title = q.replace(/^'|'$/g, '').trim().toLowerCase()
      const matched = contentItems.find(
        (it) => it.title && it.title.trim().toLowerCase() === title && it.sectionCode
      )
      if (matched) return matched.sectionCode.toUpperCase()
    }
  }

  // Không match rule cấp khóa học thành section
  const upperRule = (blocker.ruleId || '').toUpperCase()
  const courseWideRules = new Set(['STR-01', 'STR-02', 'STR-03', 'STR-04', 'STR-05', 'STR-15'])
  if (courseWideRules.has(upperRule) || targetType === 'COURSE') {
    return null
  }

  for (const code of KNOWN_STANDARD_CODES) {
    if (msg.toUpperCase().includes(code)) return code
  }
  if (/từ vựng/i.test(msg) || upperRule.startsWith('VOC-') || upperRule === 'AI-05') return 'VOCAB'
  if (/ngữ pháp/i.test(msg) || upperRule.startsWith('GRM-') || upperRule === 'AI-04') return 'GRAMMAR'
  if (/chính tả/i.test(msg) || upperRule.startsWith('DIC-')) return 'DICTATION'

  const partRuleMatch = upperRule.match(/^P([1-7])(?:-|$)/)
  if (partRuleMatch) return `PART${partRuleMatch[1]}`

  return null
}

/**
 * Chỉ giữ lại điều kiện của các phần/Part hiện có trong khóa học
 * (theo activeSectionCodes hoặc đã có nội dung PASSED/BLOCKED hoặc đang có blocker gắn vào phần đó).
 */
export function filterVisibleReadinessSections(
  allSections = [],
  activeSectionCodes = [],
  blockers = [],
  contentItems = [],
  profile = 'TOPIC',
  visibleCodesFromProfile = null
) {
  const allowedSet = new Set(
    (activeSectionCodes || []).map((c) => (c || '').toUpperCase()).filter(Boolean)
  )

  if (Array.isArray(visibleCodesFromProfile)) {
    visibleCodesFromProfile.forEach((c) => {
      if (c) allowedSet.add(c.toUpperCase())
    })
  } else if ((profile || '').toUpperCase() === 'FULL') {
    // Khi không truyền danh sách từ profile helper, giữ nguyên nếu FULL
    allSections.forEach((s) => {
      if (s?.code) allowedSet.add(s.code.toUpperCase())
    })
  }

  // Luôn bao gồm các phần đã có nội dung thực tế hoặc có blocker trỏ tới
  allSections.forEach((s) => {
    if (s?.code && (s.status === 'PASSED' || s.status === 'BLOCKED')) {
      allowedSet.add(s.code.toUpperCase())
    }
  })

  ;(blockers || []).forEach((b) => {
    const secCode = resolveBlockerSectionCode(b, contentItems)
    if (secCode) allowedSet.add(secCode)
  })

  return (allSections || []).filter((s) => s?.code && allowedSet.has(s.code.toUpperCase()))
}

/**
 * Trả về số điều kiện bắt buộc chưa thỏa mãn từ báo cáo readiness.
 */
export function getUnmetReadinessCount(readiness) {
  if (!readiness) return 0
  if (Array.isArray(readiness.blockers)) return readiness.blockers.length
  const n = Number(readiness.blockerCount)
  return Number.isFinite(n) && n > 0 ? n : 0
}
