import test from 'node:test'
import assert from 'node:assert/strict'
import {
  resolveReadinessJumpTarget,
  resolveSectionContinueTarget,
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

