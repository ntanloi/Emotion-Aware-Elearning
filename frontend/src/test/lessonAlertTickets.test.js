import test from 'node:test'
import assert from 'node:assert/strict'
import {
  TICKET_STATUS_META,
  getTicketStatusMeta,
  getCourseQualityBadgeMeta,
  getEscalationLabel,
  formatTimeSec,
  formatDeadlineCountdown,
  getAlertTotalStudents,
  isAlertTicketEligible,
  mergeTicketsAndAlerts,
  sortCoursesWithQualityPriority,
  getEnrollActionState,
  isCourseOwner,
  resolveTicketVideoPlayback,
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

test('isCourseOwner and getEnrollActionState allow teacher owners direct LEARN access without registration or payment', () => {
  const teacherUser = { id: 'teacher-1', role: 'TEACHER' }
  const otherTeacher = { id: 'teacher-2', role: 'TEACHER' }
  const studentWithSameId = { id: 'teacher-1', role: 'STUDENT' }

  const publishedPaid = { id: 'c1', teacherId: 'teacher-1', status: 'PUBLISHED', price: 990000, enrollmentBlocked: false }
  const publishedBlocked = { id: 'c2', teacherId: 'teacher-1', status: 'PUBLISHED', price: 500000, enrollmentBlocked: true }
  const publishedFree = { id: 'c3', teacherId: 'teacher-1', status: 'PUBLISHED', price: 0, enrollmentBlocked: false }

  assert.equal(isCourseOwner(publishedPaid, teacherUser), true)
  assert.equal(isCourseOwner(publishedPaid, otherTeacher), false)
  assert.equal(isCourseOwner(publishedPaid, studentWithSameId), false)
  assert.equal(isCourseOwner(publishedPaid, null), false)

  assert.equal(
    getEnrollActionState({ isEnrolled: false, course: publishedPaid, isOwner: isCourseOwner(publishedPaid, teacherUser) }),
    'LEARN',
  )
  assert.equal(
    getEnrollActionState({ isEnrolled: false, course: publishedBlocked, currentUserId: 'teacher-1', currentUserRole: 'TEACHER' }),
    'LEARN',
  )
  assert.equal(
    getEnrollActionState({ isEnrolled: false, course: publishedFree, isOwner: isCourseOwner(publishedFree, teacherUser) }),
    'LEARN',
  )
  assert.equal(
    getEnrollActionState({ isEnrolled: false, course: publishedPaid, currentUserId: 'teacher-2', currentUserRole: 'TEACHER' }),
    'PAY_AND_ENROLL',
  )
})

test('getAlertTotalStudents and isAlertTicketEligible support Jackson lowercase nstudents serialization', () => {
  const jacksonAlert = { severity: 'HIGH', dominantState: 'CONFUSED', nstudents: 12 }
  assert.equal(getAlertTotalStudents(jacksonAlert), 12)
  assert.equal(isAlertTicketEligible(jacksonAlert), true)
  assert.equal(getAlertTotalStudents({ nStudents: 15, nstudents: 12 }), 15)
  assert.equal(getAlertTotalStudents(null), 0)
  assert.equal(isAlertTicketEligible({ severity: 'HIGH', dominantState: 'CONFUSED', nstudents: 9 }), false)
})

test('mergeTicketsAndAlerts deduplicates ticket-linked alerts, enriches tickets, sorts priorities, and isolates advisory alerts', () => {
  const tickets = [
    { id: 'tk-submitted', contentItemId: 'item-sub', status: 'FIX_SUBMITTED' },
    { id: 'tk-pending', contentItemId: 'item-1', status: 'PENDING_REVIEW' },
    { id: 'tk-assigned', contentItemId: 'item-2', status: 'ASSIGNED' },
    { id: 'tk-overdue', contentItemId: 'item-3', status: 'OVERDUE' },
    { id: 'tk-resolved', contentItemId: 'item-res', status: 'RESOLVED' },
    { id: 'tk-false', contentItemId: 'item-fp', status: 'FALSE_POSITIVE' },
  ]

  const alerts = [
    // Gắn trực tiếp theo ticketId (kể cả khi chưa phải HIGH+CONFUSED >= 10)
    {
      id: 'al-1',
      ticketId: 'tk-pending',
      contentItemId: 'item-1',
      severity: 'HIGH',
      dominantState: 'CONFUSED',
      nstudents: 12,
      recommendation: 'Nên chia nhỏ slide',
      recurringStudents: 4,
      sustainedStudents: 5,
    },
    // Không có ticketId nhưng đạt ngưỡng HIGH + CONFUSED >= 10 và trùng contentItemId với ticket mở
    {
      id: 'al-2',
      contentItemId: 'item-2',
      severity: 'HIGH',
      dominantState: 'CONFUSED',
      nstudents: 12,
      recommendation: 'Bổ sung ví dụ minh họa',
      recurringStudents: 2,
      sustainedStudents: 3,
    },
    // Alert tham khảo độc lập (MEDIUM / BORED)
    {
      id: 'al-advisory-med',
      contentItemId: 'item-1',
      severity: 'MEDIUM',
      dominantState: 'BORED',
      nstudents: 12,
      negativeRatio: 0.45,
      recommendation: 'Thêm hoạt động tương tác',
    },
    // Alert tham khảo mức HIGH nhưng chỉ có BORED (<10 học viên bối rối) -> không vào ticket
    {
      id: 'al-advisory-high-bored',
      contentItemId: 'item-4',
      severity: 'HIGH',
      dominantState: 'BORED',
      nstudents: 8,
      negativeRatio: 0.6,
    },
  ]

  const merged = mergeTicketsAndAlerts(tickets, alerts)

  // Thứ tự ưu tiên ticket: OVERDUE -> ASSIGNED -> PENDING_REVIEW -> FIX_SUBMITTED -> RESOLVED -> FALSE_POSITIVE
  assert.deepEqual(
    merged.tickets.map((t) => t.id),
    ['tk-overdue', 'tk-assigned', 'tk-pending', 'tk-submitted', 'tk-resolved', 'tk-false']
  )

  // activeTickets loại RESOLVED & FALSE_POSITIVE
  assert.deepEqual(
    merged.activeTickets.map((t) => t.id),
    ['tk-overdue', 'tk-assigned', 'tk-pending', 'tk-submitted']
  )

  // Ticket đã được gộp recommendation + số liệu tái phát từ alert tương ứng và không lặp lại trong advisoryAlerts
  const assignedTicket = merged.tickets.find((t) => t.id === 'tk-assigned')
  assert.equal(assignedTicket.recommendation, 'Bổ sung ví dụ minh họa')
  assert.equal(assignedTicket.recurringStudents, 2)
  assert.equal(assignedTicket.sustainedStudents, 3)
  assert.equal(assignedTicket.linkedAlerts.length, 1)

  const pendingTicket = merged.tickets.find((t) => t.id === 'tk-pending')
  assert.equal(pendingTicket.recommendation, 'Nên chia nhỏ slide')
  assert.equal(pendingTicket.recurringStudents, 4)

  // advisoryAlerts chỉ chứa các cảnh báo không trùng ticket và được chuẩn hóa nStudents + sắp theo độ nghiêm trọng
  assert.deepEqual(
    merged.advisoryAlerts.map((a) => a.id),
    ['al-advisory-high-bored', 'al-advisory-med']
  )
  assert.equal(merged.advisoryAlerts[0].nStudents, 8)
  assert.equal(merged.advisoryAlerts[1].nStudents, 12)
})

test('resolveTicketVideoPlayback classifies empty, MP4, Cloudinary, YouTube, and Google Drive links accurately', () => {
  assert.equal(resolveTicketVideoPlayback(null).mode, 'empty')
  assert.equal(resolveTicketVideoPlayback('   ').mode, 'empty')

  const ytWatch = resolveTicketVideoPlayback('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=15')
  assert.equal(ytWatch.mode, 'iframe')
  assert.equal(ytWatch.primaryUrl, 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0')

  const ytShort = resolveTicketVideoPlayback('https://youtu.be/dQw4w9WgXcQ')
  assert.equal(ytShort.mode, 'iframe')
  assert.equal(ytShort.primaryUrl, 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0')

  const gDrive = resolveTicketVideoPlayback('https://drive.google.com/file/d/1AbC_xYz-99/view?usp=sharing')
  assert.equal(gDrive.mode, 'drive')
  assert.equal(gDrive.primaryUrl, '/drive-proxy/download?id=1AbC_xYz-99&export=download')
  assert.equal(gDrive.fallbackUrl, 'https://drive.google.com/file/d/1AbC_xYz-99/preview')

  const mp4 = resolveTicketVideoPlayback('https://res.cloudinary.com/demo/video/upload/sea_turtle.mp4')
  assert.equal(mp4.mode, 'video')
  assert.equal(mp4.primaryUrl, 'https://res.cloudinary.com/demo/video/upload/sea_turtle.mp4')
})
