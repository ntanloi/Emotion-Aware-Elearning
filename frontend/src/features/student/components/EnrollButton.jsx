import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Play, Sparkles, CreditCard } from 'lucide-react'
import { useIsEnrolled, useEnroll } from '@student/hooks/useEnroll.js'
import { useAuthStore } from '@auth/store/authStore.js'
import { useCourse } from '@shared/hooks/useCourses.js'
import WalletCheckoutModal from '@student/components/WalletCheckoutModal.jsx'
import { getEnrollActionState, isCourseOwner } from '@shared/utils/lessonAlertTicketHelpers.js'

/**
 * EnrollButton — Xử lý logic đăng ký khóa học:
 * 1. Chưa đăng nhập -> Chuyển hướng /login
 * 2. Đã enroll -> Chuyển vào học ngay (/courses/:id/learn)
 * 3. Miễn phí (price == 0/null) -> Ghi danh trực tiếp (optimistic update)
 * 4. Có phí (price > 0) -> Mở modal thanh toán QR Code VietQR
 */
export default function EnrollButton({ course, courseId, className = "btn" }) {
  const targetId = course?.id || courseId
  const { data: fetchedCourse } = useCourse(!course && targetId ? targetId : null)
  const resolvedCourse = course || fetchedCourse
  const isEnrolled = useIsEnrolled(targetId)
  const enrollMutation = useEnroll(targetId)
  const navigate = useNavigate()
  const { isAuthenticated, user } = useAuthStore()
  const [showPaymentModal, setShowPaymentModal] = useState(false)

  const isFree = !resolvedCourse?.price || Number(resolvedCourse.price) <= 0
  const isOwner = isCourseOwner(resolvedCourse, user)
  const actionState = getEnrollActionState({
    isEnrolled,
    course: resolvedCourse,
    isOwner,
    currentUserId: user?.id,
    currentUserRole: user?.role,
  })

  if (actionState === 'LEARN') {
    return (
      <button className={className} onClick={() => navigate(`/courses/${targetId}/learn`)}>
        <Play size={16} fill="currentColor" /> Vào học ngay
      </button>
    )
  }

  if (actionState === 'SUSPENDED_BLOCKED') {
    return (
      <button
        type="button"
        className={className}
        disabled
        style={{ opacity: 0.65, cursor: 'not-allowed' }}
        title="Khóa học đang tạm đình chỉ, không tiếp nhận đăng ký mới (học viên đã đăng ký vẫn học bình thường)"
      >
        Khóa học đang tạm đình chỉ
      </button>
    )
  }

  if (actionState === 'ENROLLMENT_BLOCKED') {
    return (
      <button
        type="button"
        className={className}
        disabled
        style={{ opacity: 0.65, cursor: 'not-allowed' }}
        title="Khóa học đang tạm giới hạn nhận học viên mới trong thời gian cải thiện chất lượng (học viên đã đăng ký không bị ảnh hưởng)"
      >
        Đang tạm ngưng nhận học viên mới
      </button>
    )
  }

  const handleClick = () => {
    if (!isAuthenticated) {
      // Lưu lại URL để sau khi login quay lại
      navigate('/login')
      return
    }

    if (isFree) {
      enrollMutation.mutate()
    } else {
      setShowPaymentModal(true)
    }
  }

  return (
    <>
      <button
        className={className}
        disabled={enrollMutation.isPending}
        onClick={handleClick}
      >
        {isFree ? (
          <>
            <Sparkles size={16} /> {enrollMutation.isPending ? 'Đang đăng ký...' : 'Đăng ký học miễn phí'}
          </>
        ) : (
          <>
            <CreditCard size={16} /> Đăng ký &amp; Thanh toán
          </>
        )}
      </button>

      {showPaymentModal && resolvedCourse && (
        <WalletCheckoutModal
          course={resolvedCourse}
          holdsReward={Boolean(resolvedCourse.price && Number(resolvedCourse.price) > 0)}
          onClose={() => setShowPaymentModal(false)}
          onSuccess={() => setShowPaymentModal(false)}
        />
      )}
    </>
  )
}
