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

export function getAlertTotalStudents(alert) {
  if (!alert) return 0
  return Number(alert.nStudents ?? alert.nstudents ?? 0)
}

export function isAlertTicketEligible(alert) {
  if (!alert) return false
  if (alert.ticketId) return true
  return (
    alert.severity === 'HIGH' &&
    alert.dominantState === 'CONFUSED' &&
    getAlertTotalStudents(alert) >= 10
  )
}

const ACTIVE_TICKET_STATUSES = new Set([
  'PENDING_REVIEW',
  'ASSIGNED',
  'FIX_SUBMITTED',
  'REOPENED',
  'OVERDUE',
  'PENALIZED',
  'APPEALED',
])

const TICKET_PRIORITY = {
  OVERDUE: 1,
  REOPENED: 2,
  ASSIGNED: 3,
  PENALIZED: 4,
  APPEALED: 5,
  PENDING_REVIEW: 6,
  FIX_SUBMITTED: 7,
  RESOLVED: 8,
  APPEAL_ACCEPTED: 9,
  APPEAL_REJECTED: 10,
  FALSE_POSITIVE: 11,
}

const SEV_ORDER = { HIGH: 3, MEDIUM: 2, LOW: 1 }

/**
 * Hợp nhất danh sách Ticket và Segment Alerts:
 * - Mỗi Alert đã gắn ticketId (hoặc thuộc bài giảng đang có Ticket mở ở mức HIGH+CONFUSED)
 *   được gộp thông tin bổ trợ vào chính thẻ Ticket để tránh hiển thị trùng lặp 2 lần.
 * - Các Alert còn lại (ưu tiên vừa/thấp hoặc mất tập trung) giữ làm Gợi ý tham khảo độc lập.
 */
export function mergeTicketsAndAlerts(tickets = [], alerts = []) {
  const safeTickets = Array.isArray(tickets) ? tickets : []
  const safeAlerts = Array.isArray(alerts) ? alerts : []

  const ticketById = new Map(safeTickets.map((t) => [t.id, t]))
  const activeTicketByItemId = new Map()
  for (const t of safeTickets) {
    if (ACTIVE_TICKET_STATUSES.has(t.status) && !activeTicketByItemId.has(t.contentItemId)) {
      activeTicketByItemId.set(t.contentItemId, t)
    }
  }

  const linkedAlertsByTicketId = new Map()
  const advisoryAlerts = []

  for (const rawAlert of safeAlerts) {
    const nStu = getAlertTotalStudents(rawAlert)
    const alert = { ...rawAlert, nStudents: nStu }

    let matchedTicket = alert.ticketId ? ticketById.get(alert.ticketId) : null
    if (!matchedTicket && isAlertTicketEligible(alert)) {
      matchedTicket = activeTicketByItemId.get(alert.contentItemId) || null
    }

    if (matchedTicket) {
      if (!linkedAlertsByTicketId.has(matchedTicket.id)) {
        linkedAlertsByTicketId.set(matchedTicket.id, [])
      }
      linkedAlertsByTicketId.get(matchedTicket.id).push(alert)
    } else {
      advisoryAlerts.push(alert)
    }
  }

  const enrichedTickets = [...safeTickets]
    .sort((a, b) => (TICKET_PRIORITY[a.status] || 99) - (TICKET_PRIORITY[b.status] || 99))
    .map((t) => {
      const linked = linkedAlertsByTicketId.get(t.id) || []
      const primaryAlert = linked[0] || null
      return {
        ...t,
        linkedAlerts: linked,
        recommendation: primaryAlert?.recommendation || null,
        recurringStudents: primaryAlert?.recurringStudents ?? null,
        sustainedStudents: primaryAlert?.sustainedStudents ?? null,
        isActiveTicket: ACTIVE_TICKET_STATUSES.has(t.status),
      }
    })

  advisoryAlerts.sort((a, b) => {
    const sa = SEV_ORDER[a.severity] || 1
    const sb = SEV_ORDER[b.severity] || 1
    if (sb !== sa) return sb - sa
    return (b.negativeRatio || 0) - (a.negativeRatio || 0)
  })

  return {
    tickets: enrichedTickets,
    activeTickets: enrichedTickets.filter((t) => t.isActiveTicket),
    advisoryAlerts,
  }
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

export function isCourseOwner(course, user) {
  if (!course?.teacherId || !user?.id) return false
  if (user.role && user.role !== 'TEACHER') return false
  return String(course.teacherId) === String(user.id)
}

export function getEnrollActionState({
  isEnrolled,
  course,
  isOwner = false,
  currentUserId = null,
  currentUserRole = null,
}) {
  const ownerByUser = Boolean(
    currentUserId &&
      course?.teacherId &&
      String(course.teacherId) === String(currentUserId) &&
      (!currentUserRole || currentUserRole === 'TEACHER')
  )
  const owner = Boolean(isOwner || ownerByUser)
  if (isEnrolled || owner) return 'LEARN'
  if (course?.status === 'SUSPENDED') return 'SUSPENDED_BLOCKED'
  if (course?.enrollmentBlocked) return 'ENROLLMENT_BLOCKED'
  const isFree = !course?.price || Number(course.price) <= 0
  return isFree ? 'ENROLL_FREE' : 'PAY_AND_ENROLL'
}

/**
 * Phân tích URL video (trực tiếp MP4/Cloudinary, tương đối /uploads/..., Google Drive hoặc YouTube)
 * để chọn chế độ phát phù hợp cho trình đối chiếu bản gốc/bản sửa của Kiểm duyệt viên.
 */
export function resolveTicketVideoPlayback(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return { mode: 'empty', primaryUrl: '', fallbackUrl: '', externalUrl: '' }
  }
  const url = rawUrl.trim()
  if (!url) {
    return { mode: 'empty', primaryUrl: '', fallbackUrl: '', externalUrl: '' }
  }

  const ytMatch = url.match(
    /(?:youtube\.com\/(?:[^/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?/\s]{11})/i
  )
  if (ytMatch && ytMatch[1]) {
    return {
      mode: 'iframe',
      primaryUrl: `https://www.youtube-nocookie.com/embed/${ytMatch[1]}?rel=0`,
      fallbackUrl: '',
      externalUrl: url,
    }
  }

  const drivePathMatch = url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i)
  const driveParamMatch = !drivePathMatch && url.includes('drive.google.com')
    ? url.match(/[?&]id=([a-zA-Z0-9_-]+)/i)
    : null
  const driveId = (drivePathMatch && drivePathMatch[1]) || (driveParamMatch && driveParamMatch[1]) || null
  if (driveId) {
    return {
      mode: 'drive',
      primaryUrl: `/drive-proxy/download?id=${driveId}&export=download`,
      fallbackUrl: `https://drive.google.com/file/d/${driveId}/preview`,
      externalUrl: url,
    }
  }

  if (/player\.vimeo\.com\/video\//i.test(url) || /\/embed\//i.test(url)) {
    return {
      mode: 'iframe',
      primaryUrl: url,
      fallbackUrl: '',
      externalUrl: url,
    }
  }

  return {
    mode: 'video',
    primaryUrl: url,
    fallbackUrl: '',
    externalUrl: url,
  }
}
