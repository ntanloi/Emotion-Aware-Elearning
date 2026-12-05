import React, { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import * as alertsApi from '@teacher/api/alerts.js'
import {
  getTeacherLessonTickets,
  getTeacherPenaltyTerms,
  acceptTeacherPenaltyTerms,
  submitTeacherTicketFix,
  appealTeacherTicket,
  remeasureTeacherTicket,
} from '@teacher/api/lessonTickets.js'
import MediaUploader from '@shared/components/ui/MediaUploader.jsx'
import FieldError from '@shared/components/ui/FieldError.jsx'
import { useBlurValidation } from '@shared/hooks/useBlurValidation.js'
import { validateVideoUrl } from '@shared/utils/validators.js'
import { linkMedia } from '@shared/api/media.js'
import { useRealtimeEvent } from '@shared/realtime/index.js'
import {
  getTicketStatusMeta,
  getCourseQualityBadgeMeta,
  getEscalationLabel,
  formatTimeSec,
  formatDeadlineCountdown,
  getAlertTotalStudents,
  isAlertTicketEligible,
  mergeTicketsAndAlerts,
} from '@shared/utils/lessonAlertTicketHelpers.js'
import { formatVnDate, formatVnTime } from '@shared/utils/dateTime.js'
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
  Sparkles,
  Check,
  Users,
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
        padding: '2px 8px',
        borderRadius: 999,
        fontSize: 11,
        fontWeight: 700,
        background: palette.bg,
        color: palette.color,
        border: `1px solid ${palette.border}`,
        whiteSpace: 'nowrap',
      }}
    >
      {meta.label}
    </span>
  )
}

export default function TeacherLessonAlertTicketsPanel({
  alerts = [],
  onAcknowledgeAlert,
  onDismissAlert,
  onRefreshAlerts,
  onOpenTimeline,
  onTicketUpdated,
  toast,
}) {
  const [tickets, setTickets] = useState([])
  const [terms, setTerms] = useState(null)
  const [loading, setLoading] = useState(true)
  const [scanning, setScanning] = useState(false)
  const [acceptingTerms, setAcceptingTerms] = useState(false)
  const [viewTab, setViewTab] = useState('ACTIONABLE') // 'ACTIONABLE' | 'TICKETS' | 'ADVISORY'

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

  const { errors, field, validateAll, resetTouched } = useBlurValidation(
    { alertVideoLink: videoLinkUrl },
    { alertVideoLink: (v) => validateVideoUrl(v, { required: false }) }
  )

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

  useRealtimeEvent('lesson-alert-ticket', () => {
    loadData()
    onRefreshAlerts?.()
  })

  const { tickets: mergedTickets, activeTickets, advisoryAlerts } = useMemo(
    () => mergeTicketsAndAlerts(tickets, alerts),
    [tickets, alerts]
  )

  const visibleItems = useMemo(() => {
    if (viewTab === 'TICKETS') {
      return mergedTickets.map((t) => ({ kind: 'ticket', id: `tk-${t.id}`, data: t }))
    }
    if (viewTab === 'ADVISORY') {
      return advisoryAlerts.map((a) => ({ kind: 'alert', id: `al-${a.id}`, data: a }))
    }
    // ACTIONABLE: Ticket cần xử lý + Gợi ý tham khảo độc lập (không lặp lại)
    return [
      ...activeTickets.map((t) => ({ kind: 'ticket', id: `tk-${t.id}`, data: t })),
      ...advisoryAlerts.map((a) => ({ kind: 'alert', id: `al-${a.id}`, data: a })),
    ]
  }, [viewTab, mergedTickets, activeTickets, advisoryAlerts])

  const actionableCount = activeTickets.length + advisoryAlerts.length

  const handleScanAll = async () => {
    try {
      setScanning(true)
      await alertsApi.triggerAlertScan()
      await Promise.all([loadData(), onRefreshAlerts ? onRefreshAlerts() : Promise.resolve()])
      toast?.success?.('Đã cập nhật dữ liệu cảnh báo và ticket mới nhất.')
    } catch (err) {
      await Promise.all([loadData(), onRefreshAlerts ? onRefreshAlerts() : Promise.resolve()])
      toast?.error?.(err?.response?.data?.message || 'Không thể quét lại dữ liệu lúc này')
    } finally {
      setScanning(false)
    }
  }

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
    resetTouched()
    setSupplementHtml(ticket.fixSupplementHtml || '')
    setFixNote(ticket.fixNote || '')
    setAgreeTermsInModal(Boolean(terms?.accepted))
  }

  const handleSubmitFix = async (e) => {
    e.preventDefault()
    if (!fixTicket) return
    if (!uploadedVideo?.id && validateAll()) return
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

  return (
    <div
      style={{
        background: actionableCount > 0 ? 'rgba(239, 68, 68, 0.025)' : 'var(--surface, #ffffff)',
        border: actionableCount > 0 ? '1.5px solid rgba(239, 68, 68, 0.22)' : '1px solid var(--border, #e2e8f0)',
        borderRadius: 14,
        padding: '18px 20px',
        marginBottom: 24,
      }}
    >
      {/* Header hợp nhất */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
          marginBottom: 14,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              background: actionableCount > 0 ? 'rgba(239, 68, 68, 0.12)' : 'rgba(16, 185, 129, 0.12)',
              color: actionableCount > 0 ? '#dc2626' : '#059669',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            {actionableCount > 0 ? <ShieldAlert size={19} /> : <CheckCircle2 size={19} />}
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <h4 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: 'var(--text-main)' }}>
                Cảnh báo điểm nghẽn &amp; Ticket xử lý (90 ngày)
              </h4>
              {activeTickets.length > 0 && (
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: 999,
                    background: '#fee2e2',
                    color: '#991b1b',
                  }}
                >
                  {activeTickets.length} ticket
                </span>
              )}
              {advisoryAlerts.length > 0 && (
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: 999,
                    background: '#fef3c7',
                    color: '#92400e',
                  }}
                >
                  {advisoryAlerts.length} gợi ý tham khảo
                </span>
              )}
              {terms?.shadowMode && (
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    padding: '2px 8px',
                    borderRadius: 999,
                    background: '#ede9fe',
                    color: '#5b21b6',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <FlaskConical size={11} /> Thử nghiệm (chưa trừ tiền thật)
                </span>
              )}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-dim)', marginTop: 2 }}>
              Gom gọn các cảnh báo trùng bài vào từng Ticket để theo dõi hạn 90 ngày; sửa sớm ≤ 30 ngày nhận huy hiệu{' '}
              <strong>Phản hồi nhanh</strong>.
            </div>
          </div>
        </div>

        <button
          type="button"
          className="btn secondary sm flex-row"
          onClick={handleScanAll}
          disabled={scanning}
          style={{ gap: 5, fontSize: 12, padding: '6px 12px' }}
          title="Quét lại dữ liệu cảm xúc và làm mới danh sách ticket"
        >
          <RefreshCw size={12} className={scanning ? 'spin' : ''} />
          <span>{scanning ? 'Đang quét...' : 'Quét lại AI'}</span>
        </button>
      </div>

      {/* Điều khoản pháp lý / đồng ý */}
      {terms && !terms.accepted ? (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: 10,
            background: '#fffbeb',
            border: '1px solid #fde68a',
            marginBottom: 14,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
            fontSize: 12.5,
          }}
        >
          <div style={{ flex: 1, minWidth: 250 }}>
            <strong>Điều khoản đảm bảo chất lượng ({terms.termsVersion}):</strong> Giảng viên có {terms.deadlineDays || 90} ngày (+{terms.graceDays || 7} ngày ân hạn) khắc phục ticket đã xác minh (nhắc ngày 30, 60, 80, 87). Quá hạn kích hoạt chế tài bậc thang (tối đa {terms.escrowDeductionPercent || 10}% quỹ giữ khóa học; được kháng nghị).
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
      ) : terms?.accepted ? (
        <div style={{ fontSize: 11.5, color: '#059669', marginBottom: 12, display: 'flex', alignItems: 'center', gap: 5 }}>
          <CheckCircle2 size={13} />
          <span>
            Đã đồng ý điều khoản chất lượng ({terms.acceptedVersion}) lúc {formatVnTime(terms.acceptedAt)} {formatVnDate(terms.acceptedAt)}.
          </span>
        </div>
      ) : null}

      {/* Tabs lọc gọn */}
      <div
        style={{
          display: 'flex',
          gap: 6,
          flexWrap: 'wrap',
          marginBottom: 14,
          paddingBottom: 10,
          borderBottom: '1px solid var(--border-subtle, #e2e8f0)',
        }}
      >
        {[
          { key: 'ACTIONABLE', label: `Cần xử lý (${actionableCount})` },
          { key: 'TICKETS', label: `Ticket 90 ngày (${mergedTickets.length})` },
          { key: 'ADVISORY', label: `Gợi ý tham khảo (${advisoryAlerts.length})` },
        ].map((tab) => {
          const active = viewTab === tab.key
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setViewTab(tab.key)}
              style={{
                padding: '5px 12px',
                borderRadius: 999,
                border: active ? '1px solid var(--accent)' : '1px solid var(--border, #e2e8f0)',
                background: active ? 'var(--accent)' : '#ffffff',
                color: active ? '#ffffff' : 'var(--text-main)',
                fontSize: 12,
                fontWeight: active ? 700 : 500,
                cursor: 'pointer',
              }}
            >
              {tab.label}
            </button>
          )
        })}
      </div>

      {/* Danh sách hợp nhất */}
      {loading && visibleItems.length === 0 ? (
        <div style={{ padding: '20px 0', textAlign: 'center', fontSize: 13, color: 'var(--text-dim)' }}>
          Đang tải dữ liệu điểm nghẽn...
        </div>
      ) : visibleItems.length === 0 ? (
        <div
          style={{
            padding: '18px 14px',
            borderRadius: 10,
            background: '#f8fafc',
            border: '1px dashed var(--border, #cbd5e1)',
            fontSize: 13,
            color: 'var(--text-dim)',
            textAlign: 'center',
          }}
        >
          {viewTab === 'TICKETS'
            ? 'Chưa có ticket điểm nghẽn nào.'
            : viewTab === 'ADVISORY'
            ? 'Không có gợi ý tham khảo độc lập nào đang mở.'
            : 'Tuyệt vời! Hiện không có đoạn bài giảng hoặc ticket nào cần xử lý.'}
        </div>
      ) : (
        <div style={{ maxHeight: 540, overflowY: 'auto', paddingRight: 4, scrollbarWidth: 'thin' }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 420px), 1fr))',
              gap: 14,
            }}
          >
            {visibleItems.map((entry) => {
              if (entry.kind === 'ticket') {
                const tk = entry.data
                const qBadge = getCourseQualityBadgeMeta(tk.courseQualityBadge)
                const canSubmitFix = ['ASSIGNED', 'REOPENED', 'OVERDUE'].includes(tk.status)
                const canAppeal = ['ASSIGNED', 'REOPENED', 'OVERDUE', 'PENALIZED'].includes(tk.status) && !tk.appealedAt
                const borderLeftColor =
                  tk.status === 'RESOLVED' || tk.status === 'APPEAL_ACCEPTED'
                    ? '#16a34a'
                    : tk.status === 'FIX_SUBMITTED'
                    ? '#2563eb'
                    : tk.status === 'PENDING_REVIEW' || tk.status === 'APPEALED'
                    ? '#d97706'
                    : '#dc2626'

                return (
                  <div
                    key={entry.id}
                    style={{
                      background: '#ffffff',
                      border: '1px solid var(--border, #e2e8f0)',
                      borderLeft: `4px solid ${borderLeftColor}`,
                      borderRadius: 12,
                      padding: 14,
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: 10,
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                        <span
                          style={{
                            fontSize: 11.5,
                            fontWeight: 700,
                            background: 'var(--surface-2, #f8fafc)',
                            padding: '2px 8px',
                            borderRadius: 6,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                          }}
                        >
                          <Clock size={11} /> Mốc: {formatTimeSec(tk.primaryStartSec)} - {formatTimeSec(tk.primaryEndSec)}
                        </span>
                        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', alignItems: 'center' }}>
                          <StatusTag status={tk.status} />
                          {tk.fastResponder && (
                            <span
                              style={{
                                fontSize: 10.5,
                                fontWeight: 700,
                                padding: '2px 7px',
                                borderRadius: 999,
                                background: '#dcfce7',
                                color: '#166534',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 3,
                              }}
                            >
                              <Zap size={10} /> ≤ 30 ngày
                            </span>
                          )}
                          {qBadge && !tk.fastResponder && (
                            <span
                              style={{
                                fontSize: 10.5,
                                fontWeight: 600,
                                padding: '2px 7px',
                                borderRadius: 999,
                                background: '#fef3c7',
                                color: '#92400e',
                              }}
                            >
                              {qBadge.label}
                            </span>
                          )}
                        </div>
                      </div>

                      <div style={{ fontWeight: 700, fontSize: 13.5, color: 'var(--text-main)' }}>
                        {tk.lessonTitle || 'Bài giảng video'}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-dim)', marginBottom: 8 }}>
                        Khóa: {tk.courseTitle}
                      </div>

                      <div
                        style={{
                          background: '#f8fafc',
                          borderRadius: 8,
                          padding: '8px 10px',
                          fontSize: 12,
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 5,
                          marginBottom: 8,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                          <span style={{ color: 'var(--text-dim)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <Users size={12} /> Bị ảnh hưởng:
                          </span>
                          <strong style={{ color: '#dc2626' }}>
                            {tk.baselineAffectedStudents}/{tk.baselineTotalStudents} học viên (
                            {Math.round(Number(tk.baselineConfusedRatio || 0) * 100)}% bối rối)
                          </strong>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                            <span style={{ fontSize: 11, fontWeight: 600, padding: '1px 6px', borderRadius: 4, background: 'rgba(239,68,68,0.12)', color: '#dc2626' }}>
                              Bối rối
                            </span>
                            {(tk.recurringStudents > 0 || tk.sustainedStudents > 0) && (
                              <span style={{ fontSize: 11, fontWeight: 600, padding: '1px 6px', borderRadius: 4, background: tk.recurringStudents > 0 ? 'rgba(168,85,247,0.12)' : 'rgba(59,130,246,0.12)', color: tk.recurringStudents > 0 ? '#7c3aed' : '#2563eb' }}>
                                {tk.recurringStudents > 0 ? `Tái phát (${tk.recurringStudents} em)` : `Kéo dài (${tk.sustainedStudents} em)`}
                              </span>
                            )}
                          </div>
                          <span style={{ fontSize: 11.5, color: '#b45309', fontWeight: 600 }}>
                            {formatDeadlineCountdown(tk.daysRemaining, tk.status)}
                          </span>
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--text-dim)' }}>
                          {getEscalationLabel(tk.escalationLevel)}
                        </div>
                      </div>

                      {tk.moderatorComment ? (
                        <div style={{ fontSize: 12, background: '#f8fafc', padding: '7px 9px', borderRadius: 7, marginBottom: 6 }}>
                          <strong>Kiểm duyệt viên:</strong> {tk.moderatorComment}
                        </div>
                      ) : tk.recommendation ? (
                        <div
                          style={{
                            fontSize: 11.5,
                            background: 'rgba(37, 99, 235, 0.05)',
                            borderLeft: '3px solid var(--accent)',
                            padding: '6px 9px',
                            borderRadius: '0 6px 6px 0',
                            display: 'flex',
                            gap: 5,
                            marginBottom: 6,
                          }}
                        >
                          <Sparkles size={12} style={{ color: 'var(--accent)', flexShrink: 0, marginTop: 2 }} />
                          <span>{tk.recommendation}</span>
                        </div>
                      ) : null}

                      {tk.remeasureNote && (
                        <div style={{ fontSize: 11.5, background: '#f0fdf4', color: '#166534', padding: '6px 9px', borderRadius: 7, marginBottom: 6 }}>
                          <strong>Đo lại sau sửa:</strong> {tk.remeasureNote}
                        </div>
                      )}

                      {Number(tk.penaltyAmount || 0) > 0 && (
                        <div
                          style={{
                            fontSize: 11.5,
                            background: tk.penaltyApplied ? '#fef2f2' : '#f5f3ff',
                            color: tk.penaltyApplied ? '#991b1b' : '#5b21b6',
                            padding: '6px 9px',
                            borderRadius: 7,
                            marginBottom: 6,
                          }}
                        >
                          {tk.penaltyApplied
                            ? `Đã khấu trừ 10% quỹ giữ: -${formatMoney(tk.penaltyAmount)}`
                            : `[Thử nghiệm] Dự tính trừ 10% quỹ giữ nếu bật phạt thật: -${formatMoney(tk.penaltyAmount)}`}
                        </div>
                      )}

                      {tk.appealDecisionNote && (
                        <div style={{ fontSize: 11.5, background: '#eef2ff', padding: '6px 9px', borderRadius: 7 }}>
                          <strong>Kết quả kháng nghị:</strong> {tk.appealDecisionNote}
                        </div>
                      )}
                    </div>

                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', paddingTop: 4 }}>
                      {onOpenTimeline && (
                        <button
                          type="button"
                          className="btn sm secondary"
                          style={{ fontSize: 11.5 }}
                          onClick={() =>
                            onOpenTimeline({
                              contentItemId: tk.contentItemId,
                              lessonTitle: tk.lessonTitle,
                              startSec: tk.primaryStartSec,
                            })
                          }
                        >
                          <Eye size={12} /> Xem đoạn video
                        </button>
                      )}
                      {(canSubmitFix || tk.status === 'FIX_SUBMITTED') && tk.contentItemId && (
                        <Link
                          to={`/teacher/content-items/${tk.contentItemId}`}
                          className="btn sm secondary"
                          style={{ fontSize: 11.5 }}
                          title="Mở trình soạn thảo của riêng bài học này"
                        >
                          Sửa bài trực tiếp
                        </Link>
                      )}
                      {canSubmitFix && (
                        <button
                          type="button"
                          className="btn sm primary"
                          style={{ fontSize: 11.5 }}
                          onClick={() => openFixModal(tk)}
                        >
                          <Wrench size={12} /> Gửi bản sửa
                        </button>
                      )}
                      {tk.status === 'FIX_SUBMITTED' && (
                        <>
                          <button
                            type="button"
                            className="btn sm secondary"
                            style={{ fontSize: 11.5 }}
                            disabled={remeasuringId === tk.id}
                            onClick={() => handleRemeasure(tk.id)}
                          >
                            <RefreshCw size={12} /> {remeasuringId === tk.id ? 'Đang đo...' : 'Kiểm tra đo lại'}
                          </button>
                          <button
                            type="button"
                            className="btn sm secondary"
                            style={{ fontSize: 11.5 }}
                            onClick={() => openFixModal(tk)}
                          >
                            <Wrench size={12} /> Bổ sung thêm
                          </button>
                        </>
                      )}
                      {canAppeal && (
                        <button
                          type="button"
                          className="btn sm secondary"
                          style={{ fontSize: 11.5 }}
                          onClick={() => {
                            setAppealTicket(tk)
                            setAppealReason('')
                          }}
                        >
                          <Scale size={12} /> Kháng nghị
                        </button>
                      )}
                    </div>
                  </div>
                )
              }

              // Card Gợi ý tham khảo độc lập (Segment Alert chưa lên ticket)
              const alt = entry.data
              const totalStu = getAlertTotalStudents(alt)
              const sevColor = alt.severity === 'HIGH' ? 'var(--bad)' : alt.severity === 'MEDIUM' ? 'var(--warn)' : 'var(--info)'
              const sevBg = alt.severity === 'HIGH' ? 'rgba(239, 68, 68, 0.1)' : alt.severity === 'MEDIUM' ? 'rgba(245, 158, 11, 0.1)' : 'rgba(59, 130, 246, 0.1)'
              const sevLabel = alt.severity === 'HIGH' ? 'Ưu tiên cao' : alt.severity === 'MEDIUM' ? 'Ưu tiên vừa' : 'Ưu tiên thấp'
              const isBored = alt.dominantState === 'BORED'
              const isRecurring = (alt.recurringStudents || 0) > 0

              return (
                <div
                  key={entry.id}
                  style={{
                    background: '#ffffff',
                    border: '1px solid var(--border, #e2e8f0)',
                    borderLeft: `4px solid ${sevColor}`,
                    borderRadius: 12,
                    padding: 14,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 10,
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                      <span
                        style={{
                          fontSize: 11.5,
                          fontWeight: 700,
                          background: 'var(--surface-2, #f8fafc)',
                          padding: '2px 8px',
                          borderRadius: 6,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                        }}
                      >
                        <Clock size={11} /> Mốc: {alt.timeRangeLabel}
                      </span>
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          background: sevBg,
                          color: sevColor,
                          padding: '2px 8px',
                          borderRadius: 999,
                        }}
                      >
                        {sevLabel} (Tham khảo)
                      </span>
                    </div>

                    <div style={{ fontWeight: 700, fontSize: 13.5, color: 'var(--text-main)' }}>
                      {alt.lessonTitle || 'Bài giảng Video'}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-dim)', marginBottom: 8 }}>
                      Khóa: {alt.courseTitle || 'TOEIC'}
                    </div>

                    <div
                      style={{
                        background: '#f8fafc',
                        borderRadius: 8,
                        padding: '8px 10px',
                        fontSize: 12,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 5,
                        marginBottom: 8,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--text-dim)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <Users size={12} /> Bị ảnh hưởng:
                        </span>
                        <strong style={{ color: sevColor }}>
                          {alt.affectedStudents ?? totalStu}/{totalStu} học viên (
                          {alt.affectedPercent != null ? alt.affectedPercent : alt.negativePercent}%)
                        </strong>
                      </div>
                      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 600,
                            padding: '1px 6px',
                            borderRadius: 4,
                            background: isBored ? 'rgba(234, 179, 8, 0.15)' : 'rgba(239, 68, 68, 0.12)',
                            color: isBored ? 'var(--warn)' : '#dc2626',
                          }}
                        >
                          {isBored ? 'Mất tập trung' : 'Bối rối'}
                        </span>
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 600,
                            padding: '1px 6px',
                            borderRadius: 4,
                            background: isRecurring ? 'rgba(168, 85, 247, 0.12)' : 'rgba(59, 130, 246, 0.12)',
                            color: isRecurring ? '#7c3aed' : '#2563eb',
                          }}
                        >
                          {isRecurring
                            ? `Tái phát (${alt.recurringStudents} em)`
                            : `Kéo dài (${alt.sustainedStudents || alt.affectedStudents || 0} em)`}
                        </span>
                      </div>
                    </div>

                    {alt.recommendation && (
                      <div
                        style={{
                          background: 'rgba(37, 99, 235, 0.05)',
                          borderLeft: '3px solid var(--accent)',
                          borderRadius: '0 6px 6px 0',
                          padding: '6px 9px',
                          fontSize: 11.5,
                          lineHeight: 1.45,
                          display: 'flex',
                          gap: 5,
                        }}
                      >
                        <Sparkles size={12} style={{ color: 'var(--accent)', flexShrink: 0, marginTop: 2 }} />
                        <span>{alt.recommendation}</span>
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', paddingTop: 4 }}>
                    <button
                      type="button"
                      className="btn primary sm flex-row"
                      onClick={() =>
                        onOpenTimeline?.({
                          contentItemId: alt.contentItemId,
                          lessonTitle: alt.lessonTitle,
                          startSec: alt.startSec,
                        })
                      }
                      style={{ fontSize: 11.5, gap: 4 }}
                    >
                      <Eye size={12} /> Xem đoạn
                    </button>
                    <button
                      type="button"
                      className="btn secondary sm flex-row"
                      onClick={() => onAcknowledgeAlert?.(alt.id)}
                      style={{ fontSize: 11.5, gap: 4 }}
                    >
                      <Check size={12} color="var(--good)" /> Đã xem
                    </button>
                    {!isAlertTicketEligible(alt) && (
                      <button
                        type="button"
                        className="btn secondary sm flex-row"
                        onClick={() => onDismissAlert?.(alt.id)}
                        style={{ fontSize: 11.5, gap: 4, color: 'var(--text-dim)' }}
                        title="Bỏ qua cảnh báo tham khảo này"
                      >
                        <X size={12} /> Bỏ qua
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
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

            <form onSubmit={handleSubmitFix} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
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
                    type="text"
                    {...field('alertVideoLink')}
                    value={videoLinkUrl}
                    onChange={(e) => setVideoLinkUrl(e.target.value)}
                    placeholder="Hoặc dán link video mới (MP4 / Drive preview / YouTube)..."
                    style={{ flex: 1, padding: '6px 10px', fontSize: 12, borderRadius: 6, border: '1px solid var(--border, #cbd5e1)' }}
                  />
                </div>
                <FieldError name="alertVideoLink" error={errors.alertVideoLink} />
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
                  placeholder="VD: Đã quay lại đoạn 02:00-02:30 và thêm 2 ví dụ minh họa..."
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
