import test from 'node:test'
import assert from 'node:assert/strict'
import {
  canRoleAccessChatbot,
  canUseChatbotInLayout,
  isTeacherWorkspaceRoute,
} from '../features/student/utils/chatbotAccess.js'

const student = { id: 'u-st', role: 'STUDENT' }
const teacher = { id: 'u-tc', role: 'TEACHER' }
const admin = { id: 'u-ad', role: 'ADMIN' }
const moderator = { id: 'u-mod', role: 'MODERATOR' }

test('isTeacherWorkspaceRoute detects teacher workspace URLs accurately', () => {
  assert.equal(isTeacherWorkspaceRoute('TEACHER', '/dashboard/teacher', ''), true)
  assert.equal(isTeacherWorkspaceRoute('TEACHER', '/teacher/courses', ''), true)
  assert.equal(isTeacherWorkspaceRoute('TEACHER', '/profile', '?view=teacher'), true)
  assert.equal(isTeacherWorkspaceRoute('TEACHER', '/courses', ''), false)
  assert.equal(isTeacherWorkspaceRoute('TEACHER', '/profile', ''), false)
  assert.equal(isTeacherWorkspaceRoute('STUDENT', '/teacher/courses', ''), false)
})

test('canRoleAccessChatbot only permits STUDENT and TEACHER roles', () => {
  assert.equal(canRoleAccessChatbot(student), true)
  assert.equal(canRoleAccessChatbot(teacher), true)
  assert.equal(canRoleAccessChatbot(admin), false)
  assert.equal(canRoleAccessChatbot(moderator), false)
  assert.equal(canRoleAccessChatbot(null), false)
})

test('canUseChatbotInLayout allows STUDENT on student routes outside learn mode', () => {
  assert.equal(canUseChatbotInLayout({ user: student, pathname: '/courses' }), true)
  assert.equal(canUseChatbotInLayout({ user: student, pathname: '/' }), true)
  assert.equal(canUseChatbotInLayout({ user: student, pathname: '/tests/attempts/1/result' }), true)
  assert.equal(
    canUseChatbotInLayout({ user: student, pathname: '/courses/c1/learn', isLearnMode: true }),
    false
  )
})

test('canUseChatbotInLayout allows TEACHER only in student area and hides in teacher workspace', () => {
  // Teacher ở khu vực Học viên -> được dùng
  assert.equal(canUseChatbotInLayout({ user: teacher, pathname: '/courses' }), true)
  assert.equal(canUseChatbotInLayout({ user: teacher, pathname: '/tests' }), true)
  assert.equal(canUseChatbotInLayout({ user: teacher, pathname: '/flashcards/review' }), true)
  assert.equal(canUseChatbotInLayout({ user: teacher, pathname: '/reports' }), true)
  assert.equal(canUseChatbotInLayout({ user: teacher, pathname: '/profile' }), true)

  // Teacher ở khu vực Giảng viên hoặc đang học bài hoặc vừa vào / -> ẩn
  assert.equal(canUseChatbotInLayout({ user: teacher, pathname: '/dashboard/teacher' }), false)
  assert.equal(canUseChatbotInLayout({ user: teacher, pathname: '/teacher/courses' }), false)
  assert.equal(canUseChatbotInLayout({ user: teacher, pathname: '/profile', search: '?view=teacher' }), false)
  assert.equal(canUseChatbotInLayout({ user: teacher, pathname: '/' }), false)
  assert.equal(
    canUseChatbotInLayout({ user: teacher, pathname: '/courses/c1/learn', isLearnMode: true }),
    false
  )
})

test('canUseChatbotInLayout blocks ADMIN and MODERATOR everywhere', () => {
  for (const pathname of ['/admin/audit-logs', '/admin/moderation', '/courses', '/dashboard/teacher']) {
    assert.equal(canUseChatbotInLayout({ user: admin, pathname }), false)
    assert.equal(canUseChatbotInLayout({ user: moderator, pathname }), false)
  }
  assert.equal(canUseChatbotInLayout({ user: null, pathname: '/courses' }), false)
})
