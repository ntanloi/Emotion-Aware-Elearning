import { AlertCircle } from 'lucide-react'

/**
 * Hiển thị dòng thông báo lỗi ngay dưới ô nhập liệu khi field có lỗi.
 */
export default function FieldError({ name, error, className = '' }) {
  if (!error) return null

  return (
    <div
      id={name ? `${name}-error` : undefined}
      className={`field-error ${className}`.trim()}
      role="alert"
    >
      <AlertCircle size={13} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
      <span>{error}</span>
    </div>
  )
}
