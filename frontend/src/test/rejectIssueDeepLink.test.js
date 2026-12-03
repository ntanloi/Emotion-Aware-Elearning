import test from 'node:test'
import assert from 'node:assert/strict'
import {
  RULE_NAMES,
  extractCourseFocusField,
  parseRejectReason,
  resolveIssueJumpTarget,
} from '../features/teacher/utils/rejectReasonParser.js'

const multiSetItems = [
  {
    id: 'item-vocab-1',
    title: 'Từ vựng: Flashcard (Nhóm 1)',
    sectionCode: 'VOCAB',
    groupId: 'grp-vocab-1',
    type: 'VOCAB_SET',
  },
  {
    id: 'item-vocab-2',
    title: 'Từ vựng: Flashcard (Nhóm 2)',
    sectionCode: 'VOCAB',
    groupId: 'grp-vocab-2',
    type: 'VOCAB_SET',
  },
  {
    id: 'item-grammar-1',
    title: 'Thì hiện tại đơn',
    sectionCode: 'GRAMMAR',
    groupId: 'grp-grm-1',
    type: 'GRAMMAR_ARTICLE',
  },
  {
    id: 'item-video-1',
    title: 'Video bài giảng: Chiến lược Part 1',
    sectionCode: 'PART1',
    groupId: 'grp-p1-1',
    type: 'VIDEO_LECTURE',
  },
  {
    id: 'item-practice-1',
    title: 'Luyện tập Part 1',
    sectionCode: 'PART1',
    groupId: 'grp-p1-1',
    type: 'PRACTICE_TEST',
  },
  {
    id: 'item-practice-3',
    title: 'Hội thoại Part 3',
    sectionCode: 'PART3',
    groupId: 'grp-p3-1',
    type: 'PRACTICE_TEST',
  },
  {
    id: 'item-dictation-1',
    title: 'Chính tả Unit 1',
    sectionCode: 'DICTATION',
    groupId: 'grp-dic-1',
    type: 'DICTATION_SET',
  },
]

test('resolveIssueJumpTarget deep-links structured VOCAB_WORD issues (VOC-13, VOC-04, VOC-05) straight to exact vocab set and word anchor', () => {
  const voc13 = resolveIssueJumpTarget(
    {
      ruleId: 'VOC-13',
      targetType: 'VOCAB_WORD',
      targetId: 'word-airport',
      contentItemId: 'item-vocab-2',
      anchorType: 'VOCAB_WORD',
      anchorId: 'word-airport',
      targetTitle: 'Từ vựng: Flashcard (Nhóm 2)',
      anchorLabel: 'Từ: "airport"',
      sectionCode: 'VOCAB',
      message: "Phiên âm IPA 'n' cho từ 'airport' có dấu hiệu bất thường hoặc không tương thích với từ điển phát âm chuẩn (CMUdict).",
    },
    'course-1',
    multiSetItems
  )

  assert.equal(voc13.targetType, 'ITEM')
  assert.equal(voc13.jumpLabel, 'Sửa bài: "Từ vựng: Flashcard (Nhóm 2)" / Từ: "airport"')
  assert.equal(
    voc13.jumpTo,
    '/teacher/content-items/item-vocab-2?focusRule=VOC-13&anchorType=VOCAB_WORD&anchorId=word-airport'
  )

  const voc04 = resolveIssueJumpTarget(
    {
      ruleId: 'VOC-04',
      targetType: 'VOCAB_WORD',
      targetId: 'word-airport',
      contentItemId: 'item-vocab-2',
      anchorType: 'VOCAB_WORD',
      anchorId: 'word-airport',
      sectionCode: 'VOCAB',
      message: "Phiên âm IPA 'n' của từ 'airport' không đúng định dạng chuẩn /.../ hoặc [...].",
    },
    'course-1',
    multiSetItems
  )

  assert.equal(voc04.targetType, 'ITEM')
  assert.equal(voc04.jumpLabel, 'Sửa bài: "Từ vựng: Flashcard (Nhóm 2)" / Từ: "airport"')
  assert.equal(
    voc04.jumpTo,
    '/teacher/content-items/item-vocab-2?focusRule=VOC-04&anchorType=VOCAB_WORD&anchorId=word-airport'
  )
})

test('resolveIssueJumpTarget fallback text parsing enters VOCAB_SET with focusWord even without backend contentItemId', () => {
  const parsed = parseRejectReason(
    `[FORMAT_ERROR] Cần sửa từ vựng\n\nCác vấn đề cần chỉnh sửa trước khi gửi duyệt lại:\n- [VOC-13] Phiên âm IPA 'n' cho từ 'airport' có dấu hiệu bất thường.\n- [VOC-04] Phiên âm IPA 'n' của từ 'airport' không đúng định dạng chuẩn /.../ hoặc [...].\n`
  )

  assert.equal(parsed.issues.length, 2)
  assert.equal(parsed.issues[0].ruleName, RULE_NAMES['VOC-13'])

  const t1 = resolveIssueJumpTarget(parsed.issues[0], 'course-1', multiSetItems)
  assert.equal(t1.targetType, 'ITEM')
  assert.equal(t1.jumpLabel, 'Sửa bài: "Từ vựng: Flashcard (Nhóm 1)" / Từ: "airport"')
  assert.equal(t1.jumpTo, '/teacher/content-items/item-vocab-1?focusRule=VOC-13&focusWord=airport')

  const t2 = resolveIssueJumpTarget(parsed.issues[1], 'course-1', multiSetItems)
  assert.equal(t2.targetType, 'ITEM')
  assert.equal(t2.jumpLabel, 'Sửa bài: "Từ vựng: Flashcard (Nhóm 1)" / Từ: "airport"')
  assert.equal(t2.jumpTo, '/teacher/content-items/item-vocab-1?focusRule=VOC-04&focusWord=airport')
})

test('resolveIssueJumpTarget deep-links QUESTION, PASSAGE, DICTATION, VIDEO, GRAMMAR, empty GROUP, and COURSE fields', () => {
  const qTarget = resolveIssueJumpTarget(
    {
      ruleId: 'CM-01',
      targetType: 'QUESTION',
      targetId: 'q-99',
      contentItemId: 'item-practice-1',
      anchorType: 'QUESTION',
      anchorId: 'q-99',
      anchorLabel: 'Câu #3',
      message: 'Câu hỏi chưa có đáp án đúng.',
    },
    'course-1',
    multiSetItems
  )
  assert.equal(qTarget.jumpLabel, 'Sửa bài: "Luyện tập Part 1" / Câu #3')
  assert.equal(
    qTarget.jumpTo,
    '/teacher/content-items/item-practice-1?focusRule=CM-01&anchorType=QUESTION&anchorId=q-99'
  )

  const pTarget = resolveIssueJumpTarget(
    {
      ruleId: 'P3-01',
      targetType: 'PASSAGE',
      targetId: 'p-12',
      contentItemId: 'item-practice-3',
      anchorType: 'PASSAGE',
      anchorId: 'p-12',
      anchorLabel: 'Đoạn văn #1',
      message: 'Đoạn hội thoại Part 3 thiếu transcript.',
    },
    'course-1',
    multiSetItems
  )
  assert.equal(pTarget.jumpLabel, 'Sửa bài: "Hội thoại Part 3" / Đoạn văn #1')
  assert.equal(
    pTarget.jumpTo,
    '/teacher/content-items/item-practice-3?focusRule=P3-01&anchorType=PASSAGE&anchorId=p-12'
  )

  const dicTarget = resolveIssueJumpTarget(
    {
      ruleId: 'DIC-01',
      targetType: 'QUESTION',
      targetId: 'dq-7',
      contentItemId: 'item-dictation-1',
      anchorType: 'QUESTION',
      anchorId: 'dq-7',
      anchorLabel: 'Câu #2 ("airport")',
      message: 'Câu chính tả thiếu file audio.',
    },
    'course-1',
    multiSetItems
  )
  assert.equal(dicTarget.jumpLabel, 'Sửa bài: "Chính tả Unit 1" / Câu #2 ("airport")')
  assert.equal(
    dicTarget.jumpTo,
    '/teacher/content-items/item-dictation-1?focusRule=DIC-01&anchorType=QUESTION&anchorId=dq-7'
  )

  const grmTarget = resolveIssueJumpTarget(
    {
      ruleId: 'GRM-02',
      targetType: 'ITEM',
      targetId: 'item-grammar-1',
      contentItemId: 'item-grammar-1',
      anchorType: 'ITEM',
      anchorId: 'item-grammar-1',
      message: 'Bài học ngữ pháp quá ngắn.',
    },
    'course-1',
    multiSetItems
  )
  assert.equal(grmTarget.jumpLabel, 'Sửa bài: "Thì hiện tại đơn" / Nội dung lý thuyết')
  assert.equal(
    grmTarget.jumpTo,
    '/teacher/content-items/item-grammar-1?focusRule=GRM-02'
  )

  const grpTarget = resolveIssueJumpTarget(
    {
      ruleId: 'STR-08',
      targetType: 'GROUP',
      targetId: 'grp-empty',
      sectionCode: 'PART2',
      targetTitle: 'Nhóm trống Part 2',
      anchorLabel: 'Nhóm: "Nhóm trống Part 2"',
      message: "Nhóm hoạt động 'Nhóm trống Part 2' đang để trống.",
    },
    'course-1',
    multiSetItems
  )
  assert.equal(grpTarget.targetType, 'GROUP')
  assert.equal(grpTarget.jumpLabel, 'Mục PART2 / Nhóm: "Nhóm trống Part 2"')
  assert.equal(grpTarget.jumpTo, '/teacher/courses/course-1/content?section=PART2&group=grp-empty')

  const txt04Target = resolveIssueJumpTarget(
    {
      ruleId: 'TXT-04',
      targetType: 'COURSE',
      targetId: 'course-1',
      anchorType: 'COURSE',
      anchorId: 'course-1',
      message: "Mô tả khóa học chứa cam kết điểm số: 'Cam kết đạt 900+ điểm'.",
    },
    'course-1',
    multiSetItems
  )
  assert.equal(txt04Target.targetType, 'COURSE_SETTINGS')
  assert.equal(txt04Target.jumpLabel, 'Cài đặt khóa học / Mô tả khóa học')
  assert.equal(txt04Target.jumpTo, '/teacher/courses/course-1/edit?focusRule=TXT-04&focusField=description')
  assert.equal(extractCourseFocusField('STR-03', 'Thiếu ảnh bìa'), 'cover')
})
