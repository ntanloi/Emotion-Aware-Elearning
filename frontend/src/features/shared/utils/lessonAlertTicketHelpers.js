/**
 * Tiện ích dùng chung cho hệ thống Ticket Cảnh báo & Khắc phục Bài giảng (GĐ 0 - GĐ 5).
 * Không phụ thuộc React/DOM để có thể kiểm thử trực tiếp bằng Node test runner.
 */

export const TICKET_STATUS_META = {
  PENDING_REVIEW: { label: 'Chờ kiểm duyệt viên', tone: 'warning' },
  FALSE_POSITIVE: { label: 'Báo động giả', tone: 'neutral' },
  ASSIGNED: { label: 'Chờ giảng viên sửa', tone: 'danger' },
  FIX_SUBMITTED: { label: 'Đã nộp bản sửa', tone: 'info' },
  RESOLVED: { label: 'Đã khắc phục', tone: 'success' },
  REOPENED: { label: 'Mở lại (chưa đạt)', tone: 'danger' },
  OVERDUE: { label: 'Quá hạn 90 ngày', tone: 'danger' },
  PENALIZED: { label: 'Đã áp dụng chế tài', tone: 'danger' },
  APPEALED: { label: 'Đang kháng nghị', tone: 'warning' },
  APPEAL_ACCEPTED: { label: 'Chấp nhận kháng nghị', tone: 'success' },
  APPEAL_REJECTED: { label: 'Bác bỏ kháng nghị', tone: 'danger' },
}

export function getTicketStatusMeta(status) {
  return TICKET_STATUS_META[status] || { label: status || 'Không xác định', tone: 'neutral' }
}

export function getCourseQualityBadgeMeta(qualityBadge) {
  if (qualityBadge === 'FAST_RESPONDER') {
    return { label: 'Phản hồi nhanh', tone: 'success', icon: 'zap' }
  }
  if (qualityBadge === 'IMPROVING') {
    return { label: 'Đang cải thiện', tone: 'warning', icon: 'wrench' }
  }
  return null
}

export function getEscalationLabel(level) {
  switch (Number(level || 1)) {
    case 4:
      return 'Mức 4: Đủ điều kiện gỡ/tạm đình chỉ khóa học'
    case 3:
      return 'Mức 3: Mất đề xuất & khóa nhận học viên mới'
    case 2:
      return 'Mức 2: Trừ 10% quỹ giữ (Escrow) & gắn nhãn cải thiện'
    default:
      return 'Mức 1: Theo dõi & nhắc nhở (hạn 90 ngày)'
  }
}

export function formatTimeSec(sec) {
  const s = Math.max(0, Math.floor(Number(sec || 0)))
  const m = Math.floor(s / 60)
  const r = s % 60
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`
}

export function formatDeadlineCountdown(daysRemaining, status) {
  if (status === 'RESOLVED' || status === 'FALSE_POSITIVE' || status === 'APPEAL_ACCEPTED') {
    return 'Đã đóng'
  }
  if (daysRemaining === null || daysRemaining === undefined) {
    return 'Chưa tính hạn'
  }
  const d = Number(daysRemaining)
  if (d < 0) return `Quá hạn ${Math.abs(d)} ngày`
  if (d === 0) return 'Hết hạn hôm nay'
  return `Còn ${d} ngày`
}

export function isAlertTicketEligible(alert) {
  if (!alert) return false
  if (alert.ticketId) return true
  return (
    alert.severity === 'HIGH' &&
    alert.dominantState === 'CONFUSED' &&
    Number(alert.nStudents || 0) >= 10
  )
}

export function sortCoursesWithQualityPriority(courses, sortKey = 'DEFAULT') {
  const list = Array.isArray(courses) ? [...courses] : []
  if (sortKey === 'PRICE_ASC') {
    return list.sort((a, b) => (a.price || 0) - (b.price || 0))
  }
  if (sortKey === 'PRICE_DESC') {
    return list.sort((a, b) => (b.price || 0) - (a.price || 0))
  }
  if (sortKey === 'RATING') {
    return list.sort(
      (a, b) =>
        (Number(b.averageRating ?? b.avgRating) || 0) -
        (Number(a.averageRating ?? a.avgRating) || 0)
    )
  }
  // Mặc định (Mức 3): ưu tiên khóa học KHÔNG bị featuredSuppressed lên trước
  return list.sort((a, b) => {
    const supA = a?.featuredSuppressed ? 1 : 0
    const supB = b?.featuredSuppressed ? 1 : 0
    if (supA !== supB) return supA - supB
    const fastA = a?.qualityBadge === 'FAST_RESPONDER' ? 0 : 1
    const fastB = b?.qualityBadge === 'FAST_RESPONDER' ? 0 : 1
    if (fastA !== fastB) return fastA - fastB
    return 0
  })
}

export function getEnrollActionState({ isEnrolled, course }) {
  if (isEnrolled) return 'LEARN'
  if (course?.status === 'SUSPENDED') return 'SUSPENDED_BLOCKED'
  if (course?.enrollmentBlocked) return 'ENROLLMENT_BLOCKED'
  const isFree = !course?.price || Number(course.price) <= 0
  return isFree ? 'ENROLL_FREE' : 'PAY_AND_ENROLL'
}
