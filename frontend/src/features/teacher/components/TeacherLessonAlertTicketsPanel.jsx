import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  getTeacherLessonTickets,
  getTeacherPenaltyTerms,
  acceptTeacherPenaltyTerms,
  submitTeacherTicketFix,
  appealTeacherTicket,
  remeasureTeacherTicket,
} from '@teacher/api/lessonTickets.js'
import MediaUploader from '@shared/components/ui/MediaUploader.jsx'
import { linkMedia } from '@shared/api/media.js'
import { useRealtimeEvent } from '@shared/realtime/index.js'
import {
  getTicketStatusMeta,
  getCourseQualityBadgeMeta,
  getEscalationLabel,
  formatTimeSec,
  formatDeadlineCountdown,
} from '@shared/utils/lessonAlertTicketHelpers.js'
import { formatVnDate, vnTime } from '@shared/utils/dateTime.js'
import {
  ShieldAlert,
  Clock,
  CheckCircle2,
  Wrench,
  Scale,
  RefreshCw,
  Eye,
  FileCheck,
  X,
  FlaskConical,
  Link as LinkIcon,
  Zap,
} from 'lucide-react'

function StatusTag({ status }) {
  const meta = getTicketStatusMeta(status)
  const palette = {
    warning: { bg: '#fef3c7', color: '#92400e', border: '#fde68a' },
    danger: { bg: '#fee2e2', color: '#991b1b', border: '#fecaca' },
    info: { bg: '#dbeafe', color: '#1e40af', border: '#bfdbfe' },
    success: { bg: '#dcfce7', color: '#166534', border: '#bbf7d0' },
    neutral: { bg: '#f1f5f9', color: '#475569', border: '#cbd5e1' },
  }[meta.tone] || { bg: '#f1f5f9', color: '#475569', border: '#cbd5e1' }

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '3px 9px',
        borderRadius: 999,
        fontSize: 11,
        fontWeight: 700,
        background: palette.bg,
        color: palette.color,
        border: `1px solid ${palette.border}`,
      }}
    >
      {meta.label}
    </span>
  )
}

export default function TeacherLessonAlertTicketsPanel({ onOpenTimeline, onTicketUpdated, toast }) {
  const [tickets, setTickets] = useState([])
  const [terms, setTerms] = useState(null)
  const [loading, setLoading] = useState(true)
  const [acceptingTerms, setAcceptingTerms] = useState(false)

  // Modal nộp bản sửa
  const [fixTicket, setFixTicket] = useState(null)
  const [uploadedVideo, setUploadedVideo] = useState(null)
  const [videoLinkUrl, setVideoLinkUrl] = useState('')
  const [supplementHtml, setSupplementHtml] = useState('')
  const [fixNote, setFixNote] = useState('')
  const [agreeTermsInModal, setAgreeTermsInModal] = useState(false)
  const [submittingFix, setSubmittingFix] = useState(false)

  // Modal kháng nghị
  const [appealTicket, setAppealTicket] = useState(null)
  const [appealReason, setAppealReason] = useState('')
  const [submittingAppeal, setSubmittingAppeal] = useState(false)

  const [remeasuringId, setRemeasuringId] = useState(null)

  const loadData = async () => {
    try {
      setLoading(true)
      const [ticketList, termsStatus] = await Promise.all([
        getTeacherLessonTickets(),
        getTeacherPenaltyTerms(),
      ])
      setTickets(Array.isArray(ticketList) ? ticketList : [])
      setTerms(termsStatus || null)
    } catch (err) {
      console.warn('Lỗi tải ticket cải thiện bài giảng:', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  useRealtimeEvent('notification', () => {
    loadData()
  })

  const handleAcceptTerms = async () => {
    try {
      setAcceptingTerms(true)
      const res = await acceptTeacherPenaltyTerms()
      setTerms(res)
      toast?.success?.('Đã xác nhận đồng ý điều khoản đảm bảo chất lượng bài giảng.')
    } catch (err) {
      toast?.error?.(err?.response?.data?.message || 'Không thể lưu xác nhận điều khoản')
    } finally {
      setAcceptingTerms(false)
    }
  }

  const openFixModal = (ticket) => {
    setFixTicket(ticket)
    setUploadedVideo(null)
    setVideoLinkUrl('')
    setSupplementHtml(ticket.fixSupplementHtml || '')
    setFixNote(ticket.fixNote || '')
    setAgreeTermsInModal(Boolean(terms?.accepted))
  }

  const handleSubmitFix = async (e) => {
    e.preventDefault()
    if (!fixTicket) return
    if (!terms?.accepted && !agreeTermsInModal) {
      toast?.error?.('Vui lòng tick đồng ý điều khoản chất lượng trước khi nộp bản sửa.')
      return
    }
    if (!uploadedVideo?.id && !videoLinkUrl.trim() && !supplementHtml.trim()) {
      toast?.error?.('Cần tải/gắn link video mới hoặc bổ sung nội dung hỗ trợ (không chấp nhận sửa hình thức).')
      return
    }

    try {
      setSubmittingFix(true)
      let newVideoMediaId = uploadedVideo?.id || null
      if (!newVideoMediaId && videoLinkUrl.trim()) {
        const linked = await linkMedia(videoLinkUrl.trim(), 'VIDEO', `Bản sửa ${fixTicket.lessonTitle || 'video'}`)
        newVideoMediaId = linked?.id || null
      }

      await submitTeacherTicketFix(fixTicket.id, {
        newVideoMediaId,
        supplementHtml: supplementHtml.trim() || null,
        fixNote: fixNote.trim() || 'Đã cập nhật nội dung cải thiện đoạn học viên bối rối',
        acceptTerms: agreeTermsInModal || Boolean(terms?.accepted),
      })

      toast?.success?.('Đã nộp bản sửa bài giảng! Kiểm duyệt viên sẽ đối chiếu và hệ thống tự động đo lại trên nhóm học viên mới.')
      setFixTicket(null)
      await loadData()
      onTicketUpdated?.()
    } catch (err) {
      toast?.error?.(err?.response?.data?.message || err?.response?.data?.error || 'Không thể nộp bản sửa')
    } finally {
      setSubmittingFix(false)
    }
  }

  const handleRemeasure = async (ticketId) => {
    try {
      setRemeasuringId(ticketId)
      const res = await remeasureTeacherTicket(ticketId)
      toast?.info?.(res?.note || `Kết quả đo lại: ${res?.status}`)
      await loadData()
      onTicketUpdated?.()
    } catch (err) {
      toast?.error?.(err?.response?.data?.message || 'Chưa thể đo lại dữ liệu')
    } finally {
      setRemeasuringId(null)
    }
  }

  const handleSubmitAppeal = async (e) => {
    e.preventDefault()
    if (!appealTicket || !appealReason.trim()) {
      toast?.error?.('Vui lòng nhập lý do giải trình/kháng nghị.')
      return
    }
    try {
      setSubmittingAppeal(true)
      await appealTeacherTicket(appealTicket.id, { reason: appealReason.trim() })
      toast?.success?.('Đã gửi kháng nghị tới Kiểm duyệt viên.')
      setAppealTicket(null)
      setAppealReason('')
      await loadData()
      onTicketUpdated?.()
    } catch (err) {
      toast?.error?.(err?.response?.data?.message || 'Không thể gửi kháng nghị')
    } finally {
      setSubmittingAppeal(false)
    }
  }

  const formatMoney = (v) => `${Number(v || 0).toLocaleString('vi-VN')} đ`

  if (loading && !terms && tickets.length === 0) {
    return null
  }

  return (
    <div
      className="card"
      style={{
        marginTop: 20,
        marginBottom: 20,
        padding: 18,
        border: '1px solid var(--border, #e2e8f0)',
        borderRadius: 14,
        background: 'var(--surface, #ffffff)',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              background: '#fef2f2',
              color: '#dc2626',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ShieldAlert size={19} />
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 15 }}>
              Ticket khắc phục điểm nghẽn đã xác minh (Hạn 90 ngày)
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-dim)' }}>
              Chỉ phát sinh khi đoạn video có ≥ 10 học viên bối rối cao và Kiểm duyệt viên xác nhận vấn đề thật. Sửa trong 30 ngày đạt huy hiệu{' '}
              <strong>Phản hồi nhanh</strong>.
            </div>
          </div>
        </div>
        {terms?.shadowMode && (
          <span
            style={{
              fontSize: 11,
              fontWeight: 600,
              padding: '4px 10px',
              borderRadius: 999,
              background: '#ede9fe',
              color: '#5b21b6',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
            }}
          >
            <FlaskConical size={12} /> Đang chạy thử nghiệm (chưa trừ tiền thật)
          </span>
        )}
      </div>

      {/* Điều khoản pháp lý / đồng ý trước khi áp dụng chế tài */}
      {terms && !terms.accepted && (
        <div
          style={{
            padding: '12px 14px',
            borderRadius: 10,
            background: '#fffbeb',
            border: '1px solid #fde68a',
            marginBottom: 14,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
            fontSize: 13,
          }}
        >
          <div style={{ flex: 1, minWidth: 260 }}>
            <strong>Điều khoản đảm bảo chất lượng ({terms.termsVersion}):</strong> Giảng viên có {terms.deadlineDays || 90} ngày
            (+{terms.graceDays || 7} ngày ân hạn) để khắc phục ticket đã xác minh (nhắc ở ngày 30, 60, 80, 87). Quá hạn mới kích hoạt bậc thang chế tài (khấu trừ tối đa{' '}
            {terms.escrowDeductionPercent || 10}% quỹ giữ của khóa học đó vào Quỹ chất lượng nền tảng; được quyền kháng nghị nếu nội dung vốn khó).
          </div>
          <button
            type="button"
            className="btn primary sm"
            disabled={acceptingTerms}
            onClick={handleAcceptTerms}
          >
            <FileCheck size={14} /> {acceptingTerms ? 'Đang lưu...' : 'Đồng ý điều khoản chất lượng'}
          </button>
        </div>
      )}

      {terms?.accepted && (
        <div style={{ fontSize: 12, color: '#059669', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
          <CheckCircle2 size={14} />
          <span>
            Đã đồng ý điều khoản chất lượng ({terms.acceptedVersion}) lúc {vnTime(terms.acceptedAt)} {formatVnDate(terms.acceptedAt)}.
          </span>
        </div>
      )}

      {tickets.length === 0 ? (
        <div
          style={{
            padding: '16px 14px',
            borderRadius: 10,
            background: '#f8fafc',
            border: '1px dashed var(--border, #cbd5e1)',
            fontSize: 13,
            color: 'var(--text-dim)',
          }}
        >
          Hiện chưa có ticket nào được Kiểm duyệt viên giao xử lý. Nếu cảnh báo ở trên ở mức <code>HIGH</code> + bối rối ≥ 10 học viên, Kiểm duyệt viên sẽ rà soát trước khi tạo ticket 90 ngày.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {tickets.map((tk) => {
            const qBadge = getCourseQualityBadgeMeta(tk.courseQualityBadge)
            const canSubmitFix = ['ASSIGNED', 'REOPENED', 'OVERDUE'].includes(tk.status)
            const canAppeal = ['ASSIGNED', 'REOPENED', 'OVERDUE', 'PENALIZED'].includes(tk.status) && !tk.appealedAt

            return (
              <div
                key={tk.id}
                style={{
                  border: '1px solid var(--border, #e2e8f0)',
                  borderRadius: 12,
                  padding: 14,
                  background: '#ffffff',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10 }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: 14 }}>{tk.lessonTitle || 'Bài giảng video'}</strong>
                      <StatusTag status={tk.status} />
                      {tk.fastResponder && (
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            padding: '2px 8px',
                            borderRadius: 999,
                            background: '#dcfce7',
                            color: '#166534',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                          }}
                        >
                          <Zap size={11} /> Phản hồi nhanh ≤ 30 ngày
                        </span>
                      )}
                      {qBadge && !tk.fastResponder && (
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 600,
                            padding: '2px 8px',
                            borderRadius: 999,
                            background: '#fef3c7',
                            color: '#92400e',
                          }}
                        >
                          {qBadge.label}
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-dim)', marginTop: 4 }}>
                      Khóa học: <strong>{tk.courseTitle}</strong> • Mốc nghẽn chính:{' '}
                      <strong>
                        {formatTimeSec(tk.primaryStartSec)} - {formatTimeSec(tk.primaryEndSec)}
                      </strong>{' '}
                      ({Math.round(Number(tk.baselineConfusedRatio || 0) * 100)}% bối rối •{' '}
                      {tk.baselineAffectedStudents}/{tk.baselineTotalStudents} học viên)
                    </div>
                    <div style={{ fontSize: 12, color: '#b45309', marginTop: 4, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 600 }}>
                        <Clock size={12} /> {formatDeadlineCountdown(tk.daysRemaining, tk.status)}
                      </span>
                      <span>• {getEscalationLabel(tk.escalationLevel)}</span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {onOpenTimeline && (
                      <button
                        type="button"
                        className="btn sm secondary"
                        onClick={() =>
                          onOpenTimeline({
                            contentItemId: tk.contentItemId,
                            lessonTitle: tk.lessonTitle,
                            startSec: tk.primaryStartSec,
                          })
                        }
                      >
                        <Eye size={13} /> Xem đoạn video
                      </button>
                    )}
                    {(canSubmitFix || tk.status === 'FIX_SUBMITTED') && tk.contentItemId && (
                      <Link
                        to={`/teacher/content-items/${tk.contentItemId}`}
                        className="btn sm secondary"
                        title="Mở trực tiếp trình soạn thảo bài học này để chỉnh sửa (hỗ trợ cả khi khóa bị tạm đình chỉ)"
                      >
                        Sửa bài trực tiếp
                      </Link>
                    )}
                    {canSubmitFix && (
                      <button
                        type="button"
                        className="btn sm primary"
                        onClick={() => openFixModal(tk)}
                      >
                        <Wrench size={13} /> Gửi bản sửa
                      </button>
                    )}
                    {tk.status === 'FIX_SUBMITTED' && (
                      <>
                        <button
                          type="button"
                          className="btn sm secondary"
                          disabled={remeasuringId === tk.id}
                          onClick={() => handleRemeasure(tk.id)}
                        >
                          <RefreshCw size={13} /> {remeasuringId === tk.id ? 'Đang đo...' : 'Kiểm tra đo lại'}
                        </button>
                        <button
                          type="button"
                          className="btn sm secondary"
                          onClick={() => openFixModal(tk)}
                        >
                          <Wrench size={13} /> Bổ sung thêm
                        </button>
                      </>
                    )}
                    {canAppeal && (
                      <button
                        type="button"
                        className="btn sm secondary"
                        onClick={() => {
                          setAppealTicket(tk)
                          setAppealReason('')
                        }}
                      >
                        <Scale size={13} /> Kháng nghị
                      </button>
                    )}
                  </div>
                </div>

                {tk.moderatorComment && (
                  <div style={{ marginTop: 8, fontSize: 12, background: '#f8fafc', padding: '7px 10px', borderRadius: 8 }}>
                    <strong>Kiểm duyệt viên:</strong> {tk.moderatorComment}
                  </div>
                )}

                {tk.remeasureNote && (
                  <div style={{ marginTop: 6, fontSize: 12, background: '#f0fdf4', color: '#166534', padding: '7px 10px', borderRadius: 8 }}>
                    <strong>Đo lại sau sửa:</strong> {tk.remeasureNote}
                  </div>
                )}

                {Number(tk.penaltyAmount || 0) > 0 && (
                  <div
                    style={{
                      marginTop: 6,
                      fontSize: 12,
                      background: tk.penaltyApplied ? '#fef2f2' : '#f5f3ff',
                      color: tk.penaltyApplied ? '#991b1b' : '#5b21b6',
                      padding: '7px 10px',
                      borderRadius: 8,
                    }}
                  >
                    {tk.penaltyApplied
                      ? `Đã khấu trừ 10% quỹ giữ của khóa học: -${formatMoney(tk.penaltyAmount)} (Quỹ chất lượng).`
                      : `[Shadow Mode] Dự tính trừ 10% quỹ giữ của khóa học nếu bật phạt thật: -${formatMoney(tk.penaltyAmount)}.`}
                  </div>
                )}

                {tk.appealDecisionNote && (
                  <div style={{ marginTop: 6, fontSize: 12, background: '#eef2ff', padding: '7px 10px', borderRadius: 8 }}>
                    <strong>Kết quả kháng nghị:</strong> {tk.appealDecisionNote}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Modal Gửi bản sửa bài giảng */}
      {fixTicket && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.6)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
          onClick={() => setFixTicket(null)}
        >
          <div
            className="card"
            style={{ width: '100%', maxWidth: 560, maxHeight: '90vh', overflowY: 'auto', padding: 20, background: '#fff' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 16 }}>Gửi bản sửa: {fixTicket.lessonTitle}</h3>
              <button type="button" className="btn sm secondary" onClick={() => setFixTicket(null)}>
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmitFix} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ fontSize: 12, background: '#eff6ff', color: '#1e40af', padding: '8px 10px', borderRadius: 8 }}>
                <strong>Kiểm tra Lớp 1 (thay đổi thật):</strong> Bạn cần tải lên/gắn link video bài giảng mới <strong>hoặc</strong> bổ sung nội dung giải thích/bài tập phụ rõ ràng cho đoạn{' '}
                {formatTimeSec(fixTicket.primaryStartSec)} - {formatTimeSec(fixTicket.primaryEndSec)}. Hệ thống sẽ lưu lịch sử phiên bản và đo lại trên ≥ 10 học viên mới.
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 6 }}>
                  1. Tải video mới thay thế (tuỳ chọn nếu bạn bổ sung nội dung ở mục 2)
                </label>
                <MediaUploader
                  type="VIDEO"
                  value={uploadedVideo}
                  onChange={setUploadedVideo}
                  label="Kéo thả hoặc chọn file video đã chỉnh sửa"
                  disabled={submittingFix}
                />
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 8 }}>
                  <LinkIcon size={14} color="var(--text-dim)" />
                  <input
                    type="url"
                    value={videoLinkUrl}
                    onChange={(e) => setVideoLinkUrl(e.target.value)}
                    placeholder="Hoặc dán link video mới (MP4 / Drive preview / YouTube)..."
                    style={{ flex: 1, padding: '6px 10px', fontSize: 12, borderRadius: 6, border: '1px solid var(--border, #cbd5e1)' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
                  2. Nội dung bổ trợ / Giải thích thêm / Bài tập phụ
                </label>
                <textarea
                  rows={4}
                  value={supplementHtml}
                  onChange={(e) => setSupplementHtml(e.target.value)}
                  placeholder="Viết tóm tắt ví dụ minh họa, mẹo ghi nhớ hoặc lưu ý ở đoạn học viên hay bối rối..."
                  style={{ width: '100%', padding: 8, fontSize: 13, borderRadius: 6, border: '1px solid var(--border, #cbd5e1)' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
                  Ghi chú thay đổi gửi Kiểm duyệt viên
                </label>
                <input
                  type="text"
                  value={fixNote}
                  onChange={(e) => setFixNote(e.target.value)}
                  placeholder="VD: Đã quay lại đoạn 04:15-05:30 và thêm 2 ví dụ minh họa..."
                  style={{ width: '100%', padding: '7px 10px', fontSize: 13, borderRadius: 6, border: '1px solid var(--border, #cbd5e1)' }}
                />
              </div>

              {!terms?.accepted && (
                <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 12, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={agreeTermsInModal}
                    onChange={(e) => setAgreeTermsInModal(e.target.checked)}
                  />
                  <span>
                    Tôi đã đọc và đồng ý với điều khoản đảm bảo chất lượng bài giảng ({terms?.termsVersion}) và quy trình đo lại sau 90 ngày.
                  </span>
                </label>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
                <button type="button" className="btn secondary sm" onClick={() => setFixTicket(null)}>
                  Hủy
                </button>
                <button type="submit" className="btn primary sm" disabled={submittingFix}>
                  {submittingFix ? 'Đang gửi...' : 'Gửi bản sửa'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Kháng nghị */}
      {appealTicket && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.6)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
          onClick={() => setAppealTicket(null)}
        >
          <div
            className="card"
            style={{ width: '100%', maxWidth: 460, padding: 20, background: '#fff' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 16 }}>Kháng nghị / Giải trình ticket</h3>
              <button type="button" className="btn sm secondary" onClick={() => setAppealTicket(null)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSubmitAppeal} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ fontSize: 12, color: 'var(--text-dim)' }}>
                Bài giảng: <strong>{appealTicket.lessonTitle}</strong>. Kiểm duyệt viên sẽ xem xét lý do khách quan (ví dụ: phần kiến thức bẫy đề vốn khó, AI nhận diện nhầm) và ghi nhận vào nhật ký kiểm toán.
              </div>
              <textarea
                rows={4}
                required
                value={appealReason}
                onChange={(e) => setAppealReason(e.target.value)}
                placeholder="Trình bày lý do kháng nghị..."
                style={{ width: '100%', padding: 8, fontSize: 13, borderRadius: 6, border: '1px solid var(--border, #cbd5e1)' }}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn secondary sm" onClick={() => setAppealTicket(null)}>
                  Đóng
                </button>
                <button type="submit" className="btn primary sm" disabled={submittingAppeal}>
                  {submittingAppeal ? 'Đang gửi...' : 'Gửi kháng nghị'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
