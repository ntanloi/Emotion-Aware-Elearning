import test from 'node:test'
import assert from 'node:assert/strict'
import {
  TICKET_STATUS_META,
  getTicketStatusMeta,
  getCourseQualityBadgeMeta,
  getEscalationLabel,
  formatTimeSec,
  formatDeadlineCountdown,
  isAlertTicketEligible,
  sortCoursesWithQualityPriority,
  getEnrollActionState,
} from '../features/shared/utils/lessonAlertTicketHelpers.js'

test('TICKET_STATUS_META maps all lifecycle statuses', () => {
  const statuses = [
    'PENDING_REVIEW',
    'FALSE_POSITIVE',
    'ASSIGNED',
    'FIX_SUBMITTED',
    'RESOLVED',
    'REOPENED',
    'OVERDUE',
    'PENALIZED',
    'APPEALED',
    'APPEAL_ACCEPTED',
    'APPEAL_REJECTED',
  ]
  for (const s of statuses) {
    assert.ok(TICKET_STATUS_META[s], `Missing status metadata for ${s}`)
    const meta = getTicketStatusMeta(s)
    assert.equal(typeof meta.label, 'string')
    assert.ok(meta.label.length > 0)
  }
})

test('getCourseQualityBadgeMeta maps FAST_RESPONDER and IMPROVING', () => {
  assert.deepEqual(getCourseQualityBadgeMeta('FAST_RESPONDER'), {
    label: 'Phản hồi nhanh',
    tone: 'success',
    icon: 'zap',
  })
  assert.deepEqual(getCourseQualityBadgeMeta('IMPROVING'), {
    label: 'Đang cải thiện',
    tone: 'warning',
    icon: 'wrench',
  })
  assert.equal(getCourseQualityBadgeMeta(null), null)
})

test('isAlertTicketEligible enforces HIGH + CONFUSED + >=10 students', () => {
  assert.equal(isAlertTicketEligible({ severity: 'HIGH', dominantState: 'CONFUSED', nStudents: 10 }), true)
  assert.equal(isAlertTicketEligible({ severity: 'HIGH', dominantState: 'CONFUSED', nStudents: 9 }), false)
  assert.equal(isAlertTicketEligible({ severity: 'HIGH', dominantState: 'BORED', nStudents: 25 }), false)
  assert.equal(isAlertTicketEligible({ severity: 'MEDIUM', dominantState: 'CONFUSED', nStudents: 30 }), false)
  assert.equal(isAlertTicketEligible({ ticketId: 'tk-1', severity: 'LOW', dominantState: 'BORED', nStudents: 1 }), true)
})

test('formatDeadlineCountdown and formatTimeSec work across boundaries', () => {
  assert.equal(formatTimeSec(125), '02:05')
  assert.equal(formatDeadlineCountdown(14, 'ASSIGNED'), 'Còn 14 ngày')
  assert.equal(formatDeadlineCountdown(0, 'ASSIGNED'), 'Hết hạn hôm nay')
  assert.equal(formatDeadlineCountdown(-5, 'OVERDUE'), 'Quá hạn 5 ngày')
  assert.equal(formatDeadlineCountdown(10, 'RESOLVED'), 'Đã đóng')
  assert.ok(getEscalationLabel(3).includes('Mức 3'))
})

test('sortCoursesWithQualityPriority suppresses featuredSuppressed in DEFAULT sort and preserves explicit sorts', () => {
  const courses = [
    { id: 'c1', title: 'Restricted', featuredSuppressed: true, qualityBadge: null, price: 100000, averageRating: 4.9 },
    { id: 'c2', title: 'Normal', featuredSuppressed: false, qualityBadge: null, price: 300000, averageRating: 4.2 },
    { id: 'c3', title: 'Fast', featuredSuppressed: false, qualityBadge: 'FAST_RESPONDER', price: 200000, averageRating: 4.5 },
  ]

  const defaultSorted = sortCoursesWithQualityPriority(courses, 'DEFAULT')
  assert.deepEqual(defaultSorted.map((c) => c.id), ['c3', 'c2', 'c1'])

  const priceAsc = sortCoursesWithQualityPriority(courses, 'PRICE_ASC')
  assert.deepEqual(priceAsc.map((c) => c.id), ['c1', 'c3', 'c2'])

  const ratingDesc = sortCoursesWithQualityPriority(courses, 'RATING')
  assert.deepEqual(ratingDesc.map((c) => c.id), ['c1', 'c3', 'c2'])
})

test('getEnrollActionState preserves learning for enrolled users on SUSPENDED courses while blocking new learners', () => {
  assert.equal(getEnrollActionState({ isEnrolled: true, course: { status: 'SUSPENDED', price: 500000 } }), 'LEARN')
  assert.equal(getEnrollActionState({ isEnrolled: false, course: { status: 'SUSPENDED', price: 500000 } }), 'SUSPENDED_BLOCKED')
  assert.equal(getEnrollActionState({ isEnrolled: false, course: { status: 'PUBLISHED', enrollmentBlocked: true, price: 500000 } }), 'ENROLLMENT_BLOCKED')
  assert.equal(getEnrollActionState({ isEnrolled: false, course: { status: 'PUBLISHED', enrollmentBlocked: false, price: 0 } }), 'ENROLL_FREE')
  assert.equal(getEnrollActionState({ isEnrolled: false, course: { status: 'PUBLISHED', enrollmentBlocked: false, price: 500000 } }), 'PAY_AND_ENROLL')
})
