import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, CheckCheck, MessageSquare, Star, Info, AlertTriangle, CheckCircle2 } from 'lucide-react'
import { useNotifications } from '@shared/hooks/useNotifications.js'
import { parseRejectReason } from '@teacher/utils/rejectReasonParser.js'
import { useAuthStore } from '@auth/store/authStore.js'
import { resolveNotificationTarget } from '@shared/utils/notificationNavigation.js'

import { parseVnDate, formatVnDate } from '@shared/utils/dateTime.js'
function formatTimeAgo(dateStr) {
  if (!dateStr) return ''
  const date = parseVnDate(dateStr)
  if (!date) return ''
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000)

  if (diffSec < 60) return 'Vừa xong'
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} phút trước`
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} giờ trước`
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)} ngày trước`
  return formatVnDate(date)
}

function formatNotificationPreview(n) {
  if (n.type === 'COURSE_REJECTED') {
    const parsed = parseRejectReason(n.content)
    const match = n.content.match(/Khóa học "([^"]+)"/)
    const title = match ? match[1] : 'Khóa học'

    if (parsed.adminNote) {
      return `Khóa học "${title}" cần sửa: "${parsed.adminNote}". Nhấn để xem chi tiết ${parsed.issues.length > 0 ? `(${parsed.issues.length} vấn đề)` : ''}.`
    }
    return `Khóa học "${title}" chưa đạt điều kiện phê duyệt. Nhấn để xem chi tiết các mục cần sửa.`
  }
  return n.content
}

export default function NotificationBell() {
  const [open, setOpen] = useState(false)
  const dropdownRef = useRef(null)
  const navigate = useNavigate()
  const role = useAuthStore((s) => s.user?.role)
  const { notifications, unreadCount, markAsRead, markAllAsRead } = useNotifications()

  // Đóng dropdown khi click/chạm bên ngoài hoặc nhấn Escape
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('touchstart', handleClickOutside, { passive: true })
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('touchstart', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  const handleItemClick = (n) => {
    if (!n.isRead) {
      markAsRead.mutate(n.id)
    }
    setOpen(false)

    // Chỉ navigate tới route hợp lệ theo vai trò (xem notificationNavigation.js)
    const target = resolveNotificationTarget(n, role)
    if (target) {
      navigate(target)
    }
  }

  const getIcon = (type) => {
    switch (type) {
      case 'COURSE_REJECTED':
        return <AlertTriangle size={16} style={{ color: '#dc2626' }} />
      case 'COURSE_APPROVED':
        return <CheckCircle2 size={16} style={{ color: '#059669' }} />
      case 'NEW_REVIEW':
        return <Star size={16} style={{ color: 'var(--warn, #f59e0b)' }} />
      case 'TEACHER_REPLY':
        return <MessageSquare size={16} style={{ color: 'var(--accent, #6366f1)' }} />
      default:
        return <Info size={16} style={{ color: 'var(--good, #10b981)' }} />
    }
  }

  return (
    <div ref={dropdownRef} className="notif-bell-wrap">
      {/* Nút bấm Chuông thông báo */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Thông báo"
        aria-expanded={open}
        aria-haspopup="true"
        className={`notif-bell-btn${open ? ' is-open' : ''}`}
      >
        <Bell size={20} />
        {unreadCount > 0 && (
          <span className="notif-bell-badge">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown danh sách thông báo */}
      {open && (
        <div className="notif-dropdown" role="dialog" aria-label="Danh sách thông báo">
          {/* Header Dropdown */}
          <div className="notif-dropdown-header">
            <div className="notif-dropdown-title-row">
              <strong className="notif-dropdown-title">Thông báo</strong>
              {unreadCount > 0 && (
                <span className="notif-unread-pill">
                  {unreadCount} mới
                </span>
              )}
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAllAsRead.mutate()}
                className="notif-mark-all-btn"
              >
                <CheckCheck size={14} /> Đọc tất cả
              </button>
            )}
          </div>

          {/* List nội dung */}
          <div className="notif-dropdown-list">
            {notifications.length === 0 ? (
              <div className="notif-dropdown-empty">
                <Bell size={32} style={{ margin: '0 auto 8px', opacity: 0.3 }} />
                <p style={{ margin: 0, fontSize: 13 }}>Bạn chưa có thông báo nào</p>
              </div>
            ) : (
              notifications.map((n) => {
                const isRejected = n.type === 'COURSE_REJECTED'
                return (
                  <div
                    key={n.id}
                    onClick={() => handleItemClick(n)}
                    className={`notif-item${!n.isRead ? ' is-unread' : ''}`}
                  >
                    <div className={`notif-item-icon${isRejected ? ' is-rejected' : ''}`}>
                      {getIcon(n.type)}
                    </div>

                    <div className="notif-item-body">
                      <div className="notif-item-title">
                        {n.title}
                      </div>
                      <div className="notif-item-preview" title={n.content}>
                        {formatNotificationPreview(n)}
                      </div>
                      <div className="notif-item-time">
                        {formatTimeAgo(n.createdAt)}
                      </div>
                    </div>

                    {!n.isRead && (
                      <span className={`notif-item-dot${isRejected ? ' is-rejected' : ''}`} />
                    )}
                  </div>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}
