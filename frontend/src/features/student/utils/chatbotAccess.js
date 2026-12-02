/**
 * Kiểm tra đường dẫn hiện tại có thuộc Khu vực Giảng viên hay không.
 */
export function isTeacherWorkspaceRoute(role, pathname = '', search = '') {
  if (String(role || '').toUpperCase() !== 'TEACHER') return false
  return (
    pathname.startsWith('/dashboard/teacher') ||
    pathname.startsWith('/teacher') ||
    (pathname === '/profile' && search.includes('view=teacher'))
  )
}

/**
 * Chỉ role Học viên (STUDENT) và Giảng viên (TEACHER) được phép sử dụng ChatBot AI.
 */
export function canRoleAccessChatbot(user) {
  const role = String(user?.role || '').toUpperCase()
  return role === 'STUDENT' || role === 'TEACHER'
}

/**
 * Kiểm tra người dùng và vị trí trang hiện tại có được hiển thị / dùng ChatBot AI không:
 * - Học viên (STUDENT) ở các trang ngoài chế độ học/làm bài trực tiếp.
 * - Giảng viên (TEACHER) chỉ khi đang ở Giao diện Học viên (ngoài khu vực /teacher, /dashboard/teacher, /profile?view=teacher).
 * - Quản trị viên (ADMIN) và Kiểm duyệt viên (MODERATOR) bị ẩn hoàn toàn.
 */
export function canUseChatbotInLayout({ user, pathname = '', search = '', isLearnMode = false }) {
  if (!user || isLearnMode) return false
  if (!canRoleAccessChatbot(user)) return false

  if (pathname.startsWith('/admin') || pathname.startsWith('/dashboard/admin')) {
    return false
  }

  const role = String(user.role || '').toUpperCase()
  if (role === 'STUDENT') {
    return !pathname.startsWith('/dashboard/teacher') && !pathname.startsWith('/teacher')
  }

  // TEACHER chỉ dùng ChatBot AI khi chuyển sang khu vực Học viên
  if (pathname === '/') return false
  return !isTeacherWorkspaceRoute(role, pathname, search)
}
