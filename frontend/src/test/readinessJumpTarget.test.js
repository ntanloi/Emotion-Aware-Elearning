import test from 'node:test'
import assert from 'node:assert/strict'
import {
  resolveReadinessJumpTarget,
  resolveSectionContinueTarget,
  resolveBlockerSectionCode,
  filterVisibleReadinessSections,
  getUnmetReadinessCount,
} from '../features/teacher/utils/rejectReasonParser.js'

const sampleItems = [
  {
    id: 'item-video-1',
    title: 'Video bài giảng: Chiến lược nghe tranh Part 1',
    sectionCode: 'PART1',
    groupId: 'grp-part1',
  },
  {
    id: 'item-grammar-1',
    title: 'Thì hiện tại đơn',
    sectionCode: 'GRAMMAR',
    groupId: 'grp-grammar',
  },
]

test('resolveReadinessJumpTarget redirects legacy ?item= URL straight to lesson editor', () => {
  const issue = {
    ruleId: 'STR-12',
    targetType: 'ITEM',
    targetId: 'item-video-1',
    message: "Bài học 'Video bài giảng: Chiến lược nghe tranh Part 1' chưa được gắn file video.",
    jumpTo: '/teacher/courses/course-1/content?item=item-video-1',
  }

  const target = resolveReadinessJumpTarget(issue.jumpTo, issue, 'course-1', sampleItems)
  assert.equal(target.targetType, 'ITEM')
  assert.equal(target.jumpTo, '/teacher/content-items/item-video-1?focusRule=STR-12')
  assert.equal(target.targetTitle, 'Video bài giảng: Chiến lược nghe tranh Part 1')
})

test('resolveReadinessJumpTarget preserves direct /teacher/content-items/:id URL and enriches focusRule', () => {
  const issue = { ruleId: 'STR-10' }
  const target = resolveReadinessJumpTarget('/teacher/content-items/item-grammar-1', issue, 'course-1', sampleItems)
  assert.equal(target.targetType, 'ITEM')
  assert.equal(target.jumpTo, '/teacher/content-items/item-grammar-1?focusRule=STR-10')
  assert.equal(target.targetTitle, 'Thì hiện tại đơn')
})

test('resolveReadinessJumpTarget matches quoted lesson title when MEDIA blocker lacks item query param', () => {
  const issue = {
    ruleId: 'STR-12',
    targetType: 'MEDIA',
    targetId: 'media-999',
    message: "Bài học 'Video bài giảng: Chiến lược nghe tranh Part 1': Video quá ngắn (12 giây, tối thiểu 30 giây).",
  }

  const target = resolveReadinessJumpTarget(null, issue, 'course-1', sampleItems)
  assert.equal(target.targetType, 'ITEM')
  assert.equal(target.jumpTo, '/teacher/content-items/item-video-1?focusRule=STR-12')
})

test('resolveReadinessJumpTarget enriches ?group= URL with section from contentItems', () => {
  const issue = { ruleId: 'STR-08', targetType: 'GROUP', targetId: 'grp-part1' }
  const target = resolveReadinessJumpTarget('/teacher/courses/course-1/content?group=grp-part1', issue, 'course-1', sampleItems)
  assert.equal(target.targetType, 'GROUP')
  assert.equal(target.jumpTo, '/teacher/courses/course-1/content?group=grp-part1&section=PART1')
})

test('resolveReadinessJumpTarget preserves section, edit, and converts legacy /curriculum URLs', () => {
  const secTarget = resolveReadinessJumpTarget('/teacher/courses/course-1/curriculum?section=VOCAB', null, 'course-1', sampleItems)
  assert.equal(secTarget.targetType, 'SECTION')
  assert.equal(secTarget.jumpTo, '/teacher/courses/course-1/content?section=VOCAB')

  const editTarget = resolveReadinessJumpTarget('/teacher/courses/course-1/edit', { ruleId: 'STR-03' }, 'course-1', sampleItems)
  assert.equal(editTarget.targetType, 'COURSE_SETTINGS')
  assert.equal(editTarget.jumpTo, '/teacher/courses/course-1/edit')
})

test('resolveSectionContinueTarget jumps directly to sole blocking lesson or sole unmet requirement item', () => {
  const secWithSingleBlocker = {
    code: 'PART1',
    requirements: [
      { key: 'video', met: true, jumpTo: '/teacher/content-items/item-video-1?focusRule=STR-12' },
      { key: 'minQuestions', met: true, jumpTo: '/teacher/courses/course-1/content?section=PART1' },
    ],
  }
  const blockers = [
    {
      ruleId: 'STR-12',
      targetType: 'ITEM',
      targetId: 'item-video-1',
      jumpTo: '/teacher/courses/course-1/content?item=item-video-1',
    },
  ]
  const res1 = resolveSectionContinueTarget(secWithSingleBlocker, blockers, 'course-1', sampleItems)
  assert.equal(res1.targetType, 'ITEM')
  assert.equal(res1.jumpTo, '/teacher/content-items/item-video-1?focusRule=STR-12')

  const secWithTwoUnmetReqs = {
    code: 'PART1',
    requirements: [
      { key: 'video', met: false, jumpTo: '/teacher/content-items/item-video-1' },
      { key: 'minQuestions', met: false, jumpTo: '/teacher/courses/course-1/content?section=PART1' },
    ],
  }
  const res2 = resolveSectionContinueTarget(secWithTwoUnmetReqs, blockers, 'course-1', sampleItems)
  assert.equal(res2.targetType, 'SECTION')
  assert.equal(res2.jumpTo, '/teacher/courses/course-1/content?section=PART1')
})

test('resolveBlockerSectionCode maps section, item, group, and message blockers accurately while leaving course-level null', () => {
  assert.equal(
    resolveBlockerSectionCode({
      ruleId: 'STR-07',
      targetType: 'SECTION',
      targetId: 'PART1',
      message: 'Mục PART1 chưa đủ số câu hỏi tối thiểu (5/6 câu hợp lệ).',
      jumpTo: '/teacher/courses/course-1/content?section=PART1',
    }, sampleItems),
    'PART1'
  )

  assert.equal(
    resolveBlockerSectionCode({
      ruleId: 'STR-09',
      targetType: 'SECTION',
      targetId: 'VOCAB',
      message: 'Mục Từ vựng (VOCAB) chưa đủ số từ tối thiểu (49/50 từ không trùng lặp).',
      jumpTo: '/teacher/courses/course-1/content?section=VOCAB',
    }, sampleItems),
    'VOCAB'
  )

  assert.equal(
    resolveBlockerSectionCode({
      ruleId: 'STR-12',
      targetType: 'ITEM',
      targetId: 'item-video-1',
      message: "Bài học 'Video bài giảng: Chiến lược nghe tranh Part 1' chưa được gắn file video.",
      jumpTo: '/teacher/content-items/item-video-1?focusRule=STR-12',
    }, sampleItems),
    'PART1'
  )

  assert.equal(
    resolveBlockerSectionCode({
      ruleId: 'STR-12',
      targetType: 'MEDIA',
      targetId: 'media-123',
      message: "Bài học 'Video bài giảng: Chiến lược nghe tranh Part 1': Video quá ngắn.",
    }, sampleItems),
    'PART1'
  )

  assert.equal(
    resolveBlockerSectionCode({
      ruleId: 'STR-03',
      targetType: 'COURSE',
      targetId: 'course-1',
      message: 'Khóa học chưa có ảnh bìa.',
    }, sampleItems),
    null
  )
})

test('filterVisibleReadinessSections hides unadded NOT_OPEN parts and updates when new parts are added', () => {
  const all10 = [
    { code: 'VOCAB', status: 'BLOCKED' },
    { code: 'GRAMMAR', status: 'NOT_OPEN' },
    { code: 'PART1', status: 'BLOCKED' },
    { code: 'PART2', status: 'NOT_OPEN' },
    { code: 'PART3', status: 'NOT_OPEN' },
    { code: 'DICTATION', status: 'NOT_OPEN' },
  ]

  // Khóa học chỉ có VOCAB và PART1 -> chỉ hiện VOCAB & PART1
  const onlyVocabPart1 = filterVisibleReadinessSections(all10, ['VOCAB', 'PART1'], [], sampleItems, 'TOPIC', ['VOCAB', 'PART1'])
  assert.deepEqual(onlyVocabPart1.map((s) => s.code), ['VOCAB', 'PART1'])

  // Khi giảng viên thêm Part 2 (+ Thêm nội dung khóa học) -> tự cập nhật thêm PART2
  const addedPart2 = filterVisibleReadinessSections(all10, ['VOCAB', 'PART1', 'PART2'], [], sampleItems, 'TOPIC', ['VOCAB', 'PART1', 'PART2'])
  assert.deepEqual(addedPart2.map((s) => s.code), ['VOCAB', 'PART1', 'PART2'])

  // Khóa học chưa thêm phần nào -> không hiện danh sách 10 phần rỗng
  const emptyTopic = filterVisibleReadinessSections(
    [{ code: 'VOCAB', status: 'NOT_OPEN' }, { code: 'PART1', status: 'NOT_OPEN' }],
    [],
    [],
    [],
    'TOPIC',
    []
  )
  assert.deepEqual(emptyTopic, [])
})

test('resolveReadinessJumpTarget and resolveSectionContinueTarget upgrade STR-07, STR-09, STR-11 section links directly to item editor', () => {
  const richItems = [
    ...sampleItems,
    { id: 'item-vocab-1', title: 'Bộ từ vựng Part 1', sectionCode: 'VOCAB', type: 'VOCAB_SET' },
    { id: 'item-practice-1', title: 'Luyện tập Part 1', sectionCode: 'PART1', type: 'PRACTICE_TEST' },
    { id: 'item-dictation-1', title: 'Chính tả Unit 1', sectionCode: 'DICTATION', type: 'DICTATION_SET' },
  ]

  const vocabTarget = resolveReadinessJumpTarget(
    '/teacher/courses/course-1/content?section=VOCAB',
    {
      ruleId: 'STR-09',
      targetType: 'SECTION',
      targetId: 'VOCAB',
      message: 'Mục Từ vựng (VOCAB) chưa đủ số từ tối thiểu (49/50 từ không trùng lặp).',
    },
    'course-1',
    richItems
  )
  assert.equal(vocabTarget.targetType, 'ITEM')
  assert.equal(vocabTarget.jumpTo, '/teacher/content-items/item-vocab-1?focusRule=STR-09')

  const part1PracticeTarget = resolveReadinessJumpTarget(
    '/teacher/courses/course-1/content?section=PART1',
    {
      ruleId: 'STR-07',
      targetType: 'SECTION',
      targetId: 'PART1',
      message: 'Mục PART1 chưa đủ số câu hỏi tối thiểu (5/6 câu hợp lệ).',
    },
    'course-1',
    richItems
  )
  assert.equal(part1PracticeTarget.targetType, 'ITEM')
  assert.equal(part1PracticeTarget.jumpTo, '/teacher/content-items/item-practice-1?focusRule=STR-07')

  const dictationTarget = resolveReadinessJumpTarget(
    '/teacher/courses/course-1/content?section=DICTATION',
    {
      ruleId: 'STR-11',
      targetType: 'SECTION',
      targetId: 'DICTATION',
      message: 'Mục Chính tả chưa đủ số câu nghe chép tối thiểu (3/10 câu có file âm thanh).',
    },
    'course-1',
    richItems
  )
  assert.equal(dictationTarget.targetType, 'ITEM')
  assert.equal(dictationTarget.jumpTo, '/teacher/content-items/item-dictation-1?focusRule=STR-11')

  const vocabContinue = resolveSectionContinueTarget(
    {
      code: 'VOCAB',
      requirements: [
        { key: 'minWords', label: 'Số từ vựng không trùng', met: false, jumpTo: '/teacher/courses/course-1/content?section=VOCAB' },
      ],
    },
    [],
    'course-1',
    richItems
  )
  assert.equal(vocabContinue.targetType, 'ITEM')
  assert.equal(vocabContinue.jumpTo, '/teacher/content-items/item-vocab-1?focusRule=STR-09')
})

test('getUnmetReadinessCount returns exact unmet blocker count for sidebar notification badge', () => {
  assert.equal(getUnmetReadinessCount(null), 0)
  assert.equal(getUnmetReadinessCount({ blockers: [{ ruleId: 'STR-07' }, { ruleId: 'STR-09' }, { ruleId: 'STR-12' }], blockerCount: 3 }), 3)
  assert.equal(getUnmetReadinessCount({ blockers: [], blockerCount: 0 }), 0)
  assert.equal(getUnmetReadinessCount({ blockerCount: 2 }), 2)
})


