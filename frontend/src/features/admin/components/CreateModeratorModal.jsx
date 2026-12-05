import React, { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  User,
  UserPlus,
} from 'lucide-react'
import Modal from '@shared/components/ui/Modal.jsx'
import * as adminApi from '@admin/api/admin.js'

const UPPER_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
const LOWER_CHARS = 'abcdefghijkmnopqrstuvwxyz'
const DIGIT_CHARS = '23456789'
const SYMBOL_CHARS = '!@#$%&*'
const ALL_PASSWORD_CHARS = `${UPPER_CHARS}${LOWER_CHARS}${DIGIT_CHARS}${SYMBOL_CHARS}`

function pickRandomIndex(max) {
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const arr = new Uint32Array(1)
    window.crypto.getRandomValues(arr)
    return arr[0] % max
  }
  return Math.floor(Math.random() * max)
}

function generateInitialPassword(length = 12) {
  const chars = [
    UPPER_CHARS[pickRandomIndex(UPPER_CHARS.length)],
    LOWER_CHARS[pickRandomIndex(LOWER_CHARS.length)],
    DIGIT_CHARS[pickRandomIndex(DIGIT_CHARS.length)],
    SYMBOL_CHARS[pickRandomIndex(SYMBOL_CHARS.length)],
  ]
  while (chars.length < length) {
    chars.push(ALL_PASSWORD_CHARS[pickRandomIndex(ALL_PASSWORD_CHARS.length)])
  }
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = pickRandomIndex(i + 1)
    ;[chars[i], chars[j]] = [chars[j], chars[i]]
  }
  return chars.join('')
}

/**
 * Modal tạo tài khoản Kiểm duyệt viên (chỉ ADMIN dùng).
 * Kiểm duyệt viên không có luồng tự đăng ký nên admin đặt email và mật khẩu ban đầu.
 */
export default function CreateModeratorModal({ open, onClose, onCreated }) {
  const [form, setForm] = useState({ fullName: '', email: '', password: '' })
  const [showPassword, setShowPassword] = useState(false)
  const [copied, setCopied] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const copyTimerRef = useRef(null)

  useEffect(() => {
    if (open) {
      setForm({ fullName: '', email: '', password: '' })
      setShowPassword(false)
      setCopied(false)
      setError('')
    }
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current)
        copyTimerRef.current = null
      }
    }
  }, [open])

  const set = (key) => (e) => {
    const value = e.target.value
    setForm((f) => ({ ...f, [key]: value }))
    if (error) setError('')
    if (key === 'password' && copied) setCopied(false)
  }

  const handleGeneratePassword = () => {
    const generated = generateInitialPassword(12)
    setForm((f) => ({ ...f, password: generated }))
    setShowPassword(true)
    setCopied(false)
    if (error) setError('')
  }

  const handleCopyPassword = async () => {
    if (!form.password) return
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(form.password)
      } else {
        const textarea = document.createElement('textarea')
        textarea.value = form.password
        textarea.style.position = 'fixed'
        textarea.style.opacity = '0'
        document.body.appendChild(textarea)
        textarea.select()
        const ok = document.execCommand('copy')
        document.body.removeChild(textarea)
        if (!ok) return
      }
      setCopied(true)
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current)
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000)
    } catch {
      // Bỏ qua nếu trình duyệt chặn quyền clipboard
    }
  }

  const submit = async (e) => {
    e.preventDefault()
    setError('')

    const cleanName = form.fullName.trim()
    const cleanEmail = form.email.trim()
    if (!cleanName) {
      setError('Vui lòng nhập họ và tên kiểm duyệt viên')
      return
    }
    if (!cleanEmail) {
      setError('Vui lòng nhập email đăng nhập')
      return
    }
    if (form.password.length < 8) {
      setError('Mật khẩu tối thiểu 8 ký tự')
      return
    }

    try {
      setSubmitting(true)
      const created = await adminApi.createModerator({
        fullName: cleanName,
        email: cleanEmail,
        password: form.password,
      })
      onCreated?.(created)
    } catch (err) {
      const data = err.response?.data
      setError(data?.message || data?.error || 'Không thể tạo tài khoản kiểm duyệt viên')
    } finally {
      setSubmitting(false)
    }
  }

  const pwdLen = form.password.length
  const hasPassword = pwdLen > 0

  return (
    <Modal
      open={open}
      width={520}
      className="admin-mod-modal"
      onClose={submitting ? undefined : onClose}
      title={
        <span className="admin-mod-modal-title">
          <span className="admin-mod-modal-title-badge" aria-hidden="true">
            <ShieldCheck size={19} />
          </span>
          <span className="admin-mod-modal-title-text">
            <span className="admin-mod-modal-heading">Tạo kiểm duyệt viên</span>
            <span className="admin-mod-modal-subheading">
              Cấp tài khoản nội bộ với quyền kiểm duyệt hệ thống
            </span>
          </span>
        </span>
      }
    >
      <form onSubmit={submit} className="admin-mod-modal-form">
        <div className="admin-mod-scope-card">
          <div className="admin-mod-scope-row">
            <CheckCircle2 size={15} className="admin-mod-scope-icon allow" aria-hidden="true" />
            <span>
              <strong>Được phép:</strong> Duyệt khóa học, đề thi, đánh giá, hồ sơ giảng viên và quản lý từ điển.
            </span>
          </div>
          <div className="admin-mod-scope-row">
            <Lock size={15} className="admin-mod-scope-icon restrict" aria-hidden="true" />
            <span>
              <strong>Giới hạn:</strong> Không truy cập được mục Người dùng và Tài chính.
            </span>
          </div>
        </div>

        {error && (
          <div className="admin-modal-error" role="alert">
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div className="admin-form-field">
          <label htmlFor="mod-full-name" className="admin-form-label">
            Họ và tên <span className="admin-form-required">*</span>
          </label>
          <div className="admin-input-wrap">
            <User size={16} className="admin-input-icon" aria-hidden="true" />
            <input
              id="mod-full-name"
              type="text"
              className="admin-form-input"
              placeholder="VD: Nguyễn Văn A"
              required
              maxLength={100}
              value={form.fullName}
              onChange={set('fullName')}
              disabled={submitting}
              autoFocus
            />
          </div>
        </div>

        <div className="admin-form-field">
          <label htmlFor="mod-email" className="admin-form-label">
            Email đăng nhập <span className="admin-form-required">*</span>
          </label>
          <div className="admin-input-wrap">
            <Mail size={16} className="admin-input-icon" aria-hidden="true" />
            <input
              id="mod-email"
              type="email"
              className="admin-form-input"
              placeholder="VD: moderator@elearning.vn"
              required
              maxLength={150}
              value={form.email}
              onChange={set('email')}
              disabled={submitting}
              autoComplete="off"
            />
          </div>
        </div>

        <div className="admin-form-field">
          <div className="admin-form-label-row">
            <label htmlFor="mod-password" className="admin-form-label">
              Mật khẩu ban đầu <span className="admin-form-required">*</span>
            </label>
            <button
              type="button"
              className="admin-inline-action-btn"
              onClick={handleGeneratePassword}
              disabled={submitting}
            >
              <KeyRound size={12} aria-hidden="true" />
              <span>Tạo ngẫu nhiên</span>
            </button>
          </div>
          <div className="admin-input-wrap">
            <Lock size={16} className="admin-input-icon" aria-hidden="true" />
            <input
              id="mod-password"
              type={showPassword ? 'text' : 'password'}
              className={`admin-form-input ${hasPassword ? 'has-two-actions' : 'has-one-action'}`}
              placeholder="Nhập tối thiểu 8 ký tự"
              required
              minLength={8}
              maxLength={72}
              value={form.password}
              onChange={set('password')}
              disabled={submitting}
              autoComplete="new-password"
            />
            <div className="admin-input-actions">
              {hasPassword && (
                <button
                  type="button"
                  className={`admin-input-icon-btn ${copied ? 'is-copied' : ''}`}
                  onClick={handleCopyPassword}
                  disabled={submitting}
                  aria-label={copied ? 'Đã sao chép mật khẩu' : 'Sao chép mật khẩu'}
                  title={copied ? 'Đã sao chép!' : 'Sao chép mật khẩu'}
                >
                  {copied ? <Check size={15} /> : <Copy size={15} />}
                </button>
              )}
              <button
                type="button"
                className="admin-input-icon-btn"
                onClick={() => setShowPassword((prev) => !prev)}
                disabled={submitting}
                aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                title={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
          <div
            className={`admin-form-hint ${
              pwdLen === 0 ? '' : pwdLen >= 8 ? 'is-valid' : 'is-warn'
            }`}
          >
            {pwdLen === 0 ? (
              <span>Tối thiểu 8 ký tự. Bấm &ldquo;Tạo ngẫu nhiên&rdquo; để sinh mật khẩu mạnh.</span>
            ) : pwdLen >= 8 ? (
              <>
                <CheckCircle2 size={13} aria-hidden="true" />
                <span>Đạt độ dài tối thiểu ({pwdLen}/72 ký tự){copied ? ' · Đã sao chép' : ''}</span>
              </>
            ) : (
              <span>Cần thêm ít nhất {8 - pwdLen} ký tự nữa ({pwdLen}/8)</span>
            )}
          </div>
        </div>

        <div className="admin-mod-modal-footer">
          <button
            type="button"
            className="admin-btn admin-btn-secondary"
            onClick={onClose}
            disabled={submitting}
          >
            Hủy
          </button>
          <button
            type="submit"
            className="admin-btn admin-btn-primary"
            disabled={submitting}
          >
            {submitting ? (
              <>
                <Loader2 size={15} className="spin" aria-hidden="true" />
                <span>Đang tạo...</span>
              </>
            ) : (
              <>
                <UserPlus size={15} aria-hidden="true" />
                <span>Tạo tài khoản</span>
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  )
}
