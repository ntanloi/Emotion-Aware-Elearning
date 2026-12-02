import React, { useEffect, useState, useMemo } from 'react'
import {
  getAdminLessonAlerts,
  getAdminLessonAlertStats,
  getAdminLessonAlertDetail,
  getAdminLessonAlertTimeline,
  verifyAdminLessonTicket,
  decideAdminLessonFix,
  resolveAdminLessonAppeal,
  remeasureAdminLessonTicket,
  runAdminLessonAlertDailyJob,
} from '@admin/api/lessonAlerts.js'
import * as adminApi from '@admin/api/admin.js'
import AdminPageHeader from '@admin/components/ui/AdminPageHeader.jsx'
import { useToast, useConfirm } from '@admin/context/AdminUIContext.jsx'
import VideoEmotionTimelineModal from '@teacher/components/VideoEmotionTimelineModal.jsx'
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
  Eye,
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  Scale,
  AlertTriangle,
  FlaskConical,
  Ban,
  PlayCircle,
  Lock,
} from 'lucide-react'

const FILTER_TABS = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'PENDING_REVIEW', label: 'Chờ xác minh' },
  { key: 'ASSIGNED', label: 'Đang sửa (90d)' },
  { key: 'FIX_SUBMITTED', label: 'Đã nộp bản sửa' },
  { key: 'REOPENED', label: 'Mở lại' },
  { key: 'APPEALED', label: 'Kháng nghị' },
  { key: 'OVERDUE', label: 'Quá hạn' },
  { key: 'PENALIZED', label: 'Đã chế tài' },
  { key: 'RESOLVED', label: 'Đã đóng' },
  { key: 'FALSE_POSITIVE', label: 'Báo động giả' },
]

function StatusPill({ status }) {
  const meta = getTicketStatusMeta(status)
  const colors = {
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
        fontWeight: 600,
        background: colors.bg,
        color: colors.color,
        border: `1px solid ${colors.border}`,
        whiteSpace: 'nowrap',
      }}
    >
      {meta.label}
    </span>
  )
}

export default function AdminLessonAlertsPage() {
  const toast = useToast()
  const confirm = useConfirm()

  const [tickets, setTickets] = useState([])
  const [stats, setStats] = useState(null)
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [loading, setLoading] = useState(true)
  const [runningJob, setRunningJob] = useState(false)

  const [selectedId, setSelectedId] = useState(null)
  const [detail, setDetail] = useState(null)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [actionBusy, setActionBusy] = useState(false)
  const [commentText, setCommentText] = useState('')
  const [appealNote, setAppealNote] = useState('')

  const [timelineTicket, setTimelineTicket] = useState(null)

  const loadAll = async (filterVal = statusFilter) => {
    setLoading(true)
    try {
      const [listData, statsData] = await Promise.all([
        getAdminLessonAlerts(filterVal),
        getAdminLessonAlertStats(),
      ])
      const list = Array.isArray(listData) ? listData : []
      setTickets(list)
      setStats(statsData || null)
      if (selectedId) {
        const stillExists = list.some((t) => t.id === selectedId)
        if (!stillExists) {
          setSelectedId(null)
          setDetail(null)
        }
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Không thể tải danh sách điểm nghẽn bài giảng')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAll(statusFilter)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter])

  const handleOpenDetail = async (ticketId) => {
    setSelectedId(ticketId)
    setLoadingDetail(true)
    setCommentText('')
    setAppealNote('')
    try {
      const d = await getAdminLessonAlertDetail(ticketId)
      setDetail(d)
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Không thể tải chi tiết ticket')
    } finally {
      setLoadingDetail(false)
    }
  }

  const refreshDetailAndList = async (ticketId) => {
    await Promise.all([
      loadAll(statusFilter),
      ticketId ? handleOpenDetail(ticketId) : Promise.resolve(),
    ])
  }

  const handleVerify = async (valid) => {
    if (!detail) return
    setActionBusy(true)
    try {
      await verifyAdminLessonTicket(detail.id, { valid, comment: commentText.trim() })
      toast.success(valid ? 'Đã xác nhận lỗi thật và giao hạn 90 ngày cho giảng viên.' : 'Đã đánh dấu báo động giả để hiệu chỉnh ngưỡng.')
      await refreshDetailAndList(detail.id)
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Thao tác thất bại')
    } finally {
      setActionBusy(false)
    }
  }

  const handleRemeasure = async () => {
    if (!detail) return
    setActionBusy(true)
    try {
      const res = await remeasureAdminLessonTicket(detail.id)
      toast.info(res?.note || `Kết quả đo lại: ${res?.status}`)
      await refreshDetailAndList(detail.id)
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Không thể đo lại dữ liệu')
    } finally {
      setActionBusy(false)
    }
  }

  const handleDecideFix = async (approved) => {
    if (!detail) return
    setActionBusy(true)
    try {
      await decideAdminLessonFix(detail.id, { approved, comment: commentText.trim() })
      toast.success(approved ? 'Đã đóng ticket (bản sửa đạt yêu cầu).' : 'Đã mở lại ticket để giảng viên tiếp tục khắc phục.')
      await refreshDetailAndList(detail.id)
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Không thể lưu quyết định kiểm duyệt')
    } finally {
      setActionBusy(false)
    }
  }

  const handleResolveAppeal = async (accepted) => {
    if (!detail) return
    setActionBusy(true)
    try {
      await resolveAdminLessonAppeal(detail.id, {
        accepted,
        decisionNote: appealNote.trim() || commentText.trim(),
      })
      toast.success(accepted ? 'Đã chấp nhận kháng nghị và gỡ/hoàn chế tài.' : 'Đã bác bỏ kháng nghị.')
      await refreshDetailAndList(detail.id)
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Không thể xử lý kháng nghị')
    } finally {
      setActionBusy(false)
    }
  }

  const handleSuspendCourseLevel4 = async () => {
    if (!detail?.courseId) return
    const ok = await confirm({
      title: 'Tạm đình chỉ khóa học (Mức 4)',
      message: `Khóa học "${detail.courseTitle}" đã đạt Mức 4 quá hạn khắc phục. Bạn chắc chắn muốn gỡ/tạm đình chỉ khóa học này?`,
      confirmLabel: 'Xác nhận đình chỉ',
      danger: true,
    })
    if (!ok) return
    setActionBusy(true)
    try {
      await adminApi.suspendCourse(detail.courseId, {
        reason: commentText.trim() || `Quá hạn khắc phục điểm nghẽn cảm xúc Mức 4 (Ticket #${detail.id})`,
      })
      toast.success('Đã tạm đình chỉ khóa học theo quy trình Mức 4.')
      await refreshDetailAndList(detail.id)
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Không thể tạm đình chỉ khóa học')
    } finally {
      setActionBusy(false)
    }
  }

  const handleRunDailyJob = async () => {
    setRunningJob(true)
    try {
      await runAdminLessonAlertDailyJob()
      toast.success('Đã chạy chu kỳ nhắc hạn, đo lại tự động và cập nhật bậc thang.')
      await refreshDetailAndList(detail?.id)
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Không thể chạy tác vụ định kỳ')
    } finally {
      setRunningJob(false)
    }
  }

  const formatMoney = (v) => `${Number(v || 0).toLocaleString('vi-VN')} đ`

  const baselineRevision = useMemo(() => {
    if (!detail?.revisions?.length || !detail?.baselineRevisionId) return null
    return detail.revisions.find((r) => r.id === detail.baselineRevisionId) || null
  }, [detail])

  const fixRevision = useMemo(() => {
    if (!detail?.revisions?.length || !detail?.fixRevisionId) return null
    return detail.revisions.find((r) => r.id === detail.fixRevisionId) || null
  }, [detail])

  return (
    <div style={{ paddingBottom: 32 }}>
      <AdminPageHeader
        title="Kiểm duyệt điểm nghẽn cảm xúc bài giảng"
        badge={
          stats?.shadowMode ? (
            <span
              className="badge"
              style={{
                background: '#ede9fe',
                color: '#5b21b6',
                border: '1px solid #c4b5fd',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                fontSize: 12,
                padding: '4px 10px',
                borderRadius: 999,
              }}
            >
              <FlaskConical size={13} /> Shadow Mode đang BẬT (chưa trừ tiền thật)
            </span>
          ) : (
            <span
              className="badge"
              style={{
                background: '#fee2e2',
                color: '#991b1b',
                fontSize: 12,
                padding: '4px 10px',
                borderRadius: 999,
              }}
            >
              Chế độ thực thi phạt THẬT ({stats?.escrowDeductionPercent ?? 10}% escrow)
            </span>
          )
        }
        actions={
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn secondary sm"
              onClick={handleRunDailyJob}
              disabled={runningJob}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              <Clock size={14} /> {runningJob ? 'Đang chạy...' : 'Chạy quét hạn & đo lại'}
            </button>
            <button
              type="button"
              className="btn primary sm"
              onClick={() => loadAll(statusFilter)}
              disabled={loading}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              <RefreshCw size={14} /> Làm mới
            </button>
          </div>
        }
      />

      {/* Biểu ngữ quyền riêng tư & GĐ 5 Shadow Mode */}
      <div
        className="card"
        style={{
          padding: '12px 16px',
          marginBottom: 16,
          background: '#f8fafc',
          border: '1px solid var(--border, #e2e8f0)',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          fontSize: 13,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Lock size={16} color="#4f46e5" />
          <span>
            <strong>Bảo vệ quyền riêng tư:</strong> Chỉ tạo ticket khi cảnh báo mức <code>HIGH</code> + trạng thái{' '}
            <code>CONFUSED</code> với <strong>≥ 10 học viên</strong>. Kiểm duyệt viên chỉ xem video bài giảng và tỷ lệ tổng hợp (ẩn hoàn toàn ID học viên); mọi lượt mở đều được ghi nhật ký kiểm toán.
          </span>
        </div>
        {stats && (
          <div style={{ fontSize: 12, color: 'var(--text-dim)', display: 'flex', gap: 14 }}>
            <span>
              Báo động giả:{' '}
              <strong>
                {stats.falsePositiveCount || 0}/{(stats.verifiedRealCount || 0) + (stats.falsePositiveCount || 0)} (
                {Math.round(Number(stats.falsePositiveRate || 0) * 100)}%)
              </strong>
            </span>
            <span>
              Mô phỏng quỹ chất lượng: <strong>{formatMoney(stats.shadowSimulatedTotal)}</strong>
            </span>
          </div>
        )}
      </div>

      {/* KPI Cards */}
      {stats && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: 12,
            marginBottom: 16,
          }}
        >
          <div className="card" style={{ padding: 14 }}>
            <div style={{ fontSize: 12, color: 'var(--text-dim)' }}>Chờ xác minh</div>
            <div style={{ fontSize: 22, fontWeight: 700, color: '#d97706' }}>{stats.pendingReviewCount || 0}</div>
          </div>
          <div className="card" style={{ padding: 14 }}>
            <div style={{ fontSize: 12, color: 'var(--text-dim)' }}>Đang sửa (90 ngày)</div>
            <div style={{ fontSize: 22, fontWeight: 700, color: '#2563eb' }}>{stats.assignedCount || 0}</div>
          </div>
          <div className="card" style={{ padding: 14 }}>
            <div style={{ fontSize: 12, color: 'var(--text-dim)' }}>Đã nộp bản sửa</div>
            <div style={{ fontSize: 22, fontWeight: 700, color: '#0284c7' }}>{stats.fixSubmittedCount || 0}</div>
          </div>
          <div className="card" style={{ padding: 14 }}>
            <div style={{ fontSize: 12, color: 'var(--text-dim)' }}>Kháng nghị chờ duyệt</div>
            <div style={{ fontSize: 22, fontWeight: 700, color: '#7c3aed' }}>{stats.appealedCount || 0}</div>
          </div>
          <div className="card" style={{ padding: 14 }}>
            <div style={{ fontSize: 12, color: 'var(--text-dim)' }}>Quá hạn / Chế tài</div>
            <div style={{ fontSize: 22, fontWeight: 700, color: '#dc2626' }}>{stats.overdueOrPenalizedCount || 0}</div>
          </div>
          <div className="card" style={{ padding: 14 }}>
            <div style={{ fontSize: 12, color: 'var(--text-dim)' }}>Đã khắc phục</div>
            <div style={{ fontSize: 22, fontWeight: 700, color: '#16a34a' }}>{stats.resolvedCount || 0}</div>
          </div>
        </div>
      )}

      {/* Filter Tabs */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
        {FILTER_TABS.map((t) => {
          const active = statusFilter === t.key
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setStatusFilter(t.key)}
              className={`btn sm ${active ? 'primary' : 'secondary'}`}
              style={{ borderRadius: 999, fontSize: 12 }}
            >
              {t.label}
            </button>
          )
        })}
      </div>

      {/* Main Split View */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: detail || loadingDetail ? 'minmax(380px, 1.15fr) minmax(380px, 1fr)' : '1fr',
          gap: 16,
          alignItems: 'start',
        }}
      >
        {/* Left: Tickets Table */}
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          {loading ? (
            <div style={{ padding: 32, textAlign: 'center', color: 'var(--text-dim)' }}>Đang tải danh sách ticket...</div>
          ) : tickets.length === 0 ? (
            <div style={{ padding: 36, textAlign: 'center', color: 'var(--text-dim)' }}>
              Không có ticket nào ở trạng thái này.
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '1px solid var(--border, #e2e8f0)', textAlign: 'left' }}>
                    <th style={{ padding: '10px 12px' }}>Bài giảng / Khóa học</th>
                    <th style={{ padding: '10px 12px' }}>Đoạn nghẽn</th>
                    <th style={{ padding: '10px 12px' }}>Trạng thái</th>
                    <th style={{ padding: '10px 12px' }}>Hạn / Mức</th>
                    <th style={{ padding: '10px 12px', textAlign: 'right' }}>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {tickets.map((tk) => {
                    const isSelected = tk.id === selectedId
                    const qBadge = getCourseQualityBadgeMeta(tk.courseQualityBadge)
                    return (
                      <tr
                        key={tk.id}
                        style={{
                          borderBottom: '1px solid var(--border, #e2e8f0)',
                          background: isSelected ? '#eef2ff' : 'transparent',
                        }}
                      >
                        <td style={{ padding: '10px 12px' }}>
                          <div style={{ fontWeight: 600 }}>{tk.lessonTitle || 'Bài giảng video'}</div>
                          <div style={{ fontSize: 12, color: 'var(--text-dim)' }}>
                            {tk.courseTitle} • GV: {tk.teacherName}
                          </div>
                          {(qBadge || tk.courseEnrollmentBlocked) && (
                            <div style={{ display: 'flex', gap: 6, marginTop: 4, flexWrap: 'wrap' }}>
                              {qBadge && (
                                <span
                                  style={{
                                    fontSize: 10,
                                    fontWeight: 700,
                                    padding: '1px 6px',
                                    borderRadius: 4,
                                    background: qBadge.tone === 'success' ? '#dcfce7' : '#fef3c7',
                                    color: qBadge.tone === 'success' ? '#166534' : '#92400e',
                                  }}
                                >
                                  {qBadge.label}
                                </span>
                              )}
                              {tk.courseEnrollmentBlocked && (
                                <span
                                  style={{
                                    fontSize: 10,
                                    fontWeight: 700,
                                    padding: '1px 6px',
                                    borderRadius: 4,
                                    background: '#fee2e2',
                                    color: '#991b1b',
                                  }}
                                >
                                  Đang chặn HV mới
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                        <td style={{ padding: '10px 12px', whiteSpace: 'nowrap' }}>
                          <div style={{ fontWeight: 600 }}>
                            {formatTimeSec(tk.primaryStartSec)} - {formatTimeSec(tk.primaryEndSec)}
                          </div>
                          <div style={{ fontSize: 11, color: '#dc2626' }}>
                            {Math.round(Number(tk.baselineConfusedRatio || 0) * 100)}% bối rối ({tk.baselineAffectedStudents}/
                            {tk.baselineTotalStudents} HV)
                          </div>
                        </td>
                        <td style={{ padding: '10px 12px' }}>
                          <StatusPill status={tk.status} />
                          {tk.shadowModeCalculated && !tk.penaltyApplied && Number(tk.penaltyAmount || 0) > 0 && (
                            <div style={{ fontSize: 11, color: '#6d28d9', marginTop: 3 }}>
                              Shadow: -{formatMoney(tk.penaltyAmount)}
                            </div>
                          )}
                          {tk.penaltyApplied && Number(tk.penaltyAmount || 0) > 0 && (
                            <div style={{ fontSize: 11, color: '#b91c1c', marginTop: 3, fontWeight: 600 }}>
                              Đã trừ: -{formatMoney(tk.penaltyAmount)}
                            </div>
                          )}
                        </td>
                        <td style={{ padding: '10px 12px', fontSize: 12 }}>
                          <div>{formatDeadlineCountdown(tk.daysRemaining, tk.status)}</div>
                          <div style={{ fontSize: 11, color: 'var(--text-dim)' }}>Mức {tk.escalationLevel || 1}</div>
                        </td>
                        <td style={{ padding: '10px 12px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                          <div style={{ display: 'inline-flex', gap: 6 }}>
                            <button
                              type="button"
                              className="btn sm secondary"
                              onClick={() => setTimelineTicket(tk)}
                              title="Mở biểu đồ cảm xúc bài giảng (chỉ xem, ẩn danh)"
                            >
                              <PlayCircle size={13} /> Timeline
                            </button>
                            <button
                              type="button"
                              className="btn sm primary"
                              onClick={() => handleOpenDetail(tk.id)}
                            >
                              <Eye size={13} /> Chi tiết
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right: Ticket Inspector & Decisions */}
        {(loadingDetail || detail) && (
          <div className="card" style={{ padding: 18 }}>
            {loadingDetail ? (
              <div style={{ padding: 32, textAlign: 'center', color: 'var(--text-dim)' }}>Đang tải chi tiết ticket...</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <h3 style={{ margin: 0, fontSize: 16 }}>{detail.lessonTitle}</h3>
                      <StatusPill status={detail.status} />
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-dim)', marginTop: 4 }}>
                      Khóa học: <strong>{detail.courseTitle}</strong> • Giảng viên: <strong>{detail.teacherName}</strong>
                    </div>
                    <div style={{ fontSize: 12, color: '#b45309', marginTop: 4 }}>
                      {getEscalationLabel(detail.escalationLevel)} • {formatDeadlineCountdown(detail.daysRemaining, detail.status)}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn sm secondary"
                    onClick={() => {
                      setSelectedId(null)
                      setDetail(null)
                    }}
                  >
                    Đóng
                  </button>
                </div>

                {/* Các đoạn bị gom vào ticket */}
                <div style={{ background: '#fff7ed', border: '1px solid #fed7aa', borderRadius: 8, padding: 12 }}>
                  <div style={{ fontWeight: 600, fontSize: 12, color: '#9a3412', marginBottom: 6 }}>
                    Các đoạn bối rối cao được gom trong ticket ({detail.segments?.length || 0} đoạn)
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {(detail.segments || []).map((seg, idx) => (
                      <span
                        key={idx}
                        style={{
                          fontSize: 11,
                          padding: '3px 8px',
                          borderRadius: 6,
                          background: '#ffffff',
                          border: '1px solid #fdba74',
                        }}
                      >
                        {formatTimeSec(seg.startSec)} - {formatTimeSec(seg.endSec)} ({Math.round(Number(seg.confusedRatio || 0) * 100)}% • {seg.nStudents || 0} HV)
                      </span>
                    ))}
                  </div>
                </div>

                {/* So sánh Lớp 2: Bản gốc vs Bản đã sửa */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div style={{ border: '1px solid var(--border, #e2e8f0)', borderRadius: 8, padding: 10 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>Bản gốc lúc phát hiện</div>
                    {detail.baselineVideoUrl ? (
                      <video
                        src={detail.baselineVideoUrl}
                        controls
                        style={{ width: '100%', maxHeight: 170, borderRadius: 6, background: '#000' }}
                      />
                    ) : (
                      <div style={{ fontSize: 12, color: 'var(--text-dim)' }}>Không có video gốc</div>
                    )}
                    <div style={{ fontSize: 11, color: 'var(--text-dim)', marginTop: 6 }}>
                      Bối rối ban đầu: <strong>{Math.round(Number(detail.baselineConfusedRatio || 0) * 100)}%</strong> (
                      {detail.baselineAffectedStudents}/{detail.baselineTotalStudents} HV)
                      {baselineRevision && ` • Phiên bản #${baselineRevision.versionNumber}`}
                    </div>
                  </div>

                  <div style={{ border: '1px solid var(--border, #e2e8f0)', borderRadius: 8, padding: 10 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>Bản giảng viên đã sửa</div>
                    {detail.fixSubmittedAt ? (
                      <>
                        {detail.fixVideoUrl ? (
                          <video
                            src={detail.fixVideoUrl}
                            controls
                            style={{ width: '100%', maxHeight: 170, borderRadius: 6, background: '#000' }}
                          />
                        ) : (
                          <div style={{ fontSize: 12, color: '#0369a1' }}>
                            Cập nhật nội dung bổ trợ (giữ nguyên video gốc)
                          </div>
                        )}
                        <div style={{ fontSize: 11, color: 'var(--text-dim)', marginTop: 6 }}>
                          Nộp lúc: {vnTime(detail.fixSubmittedAt)} {formatVnDate(detail.fixSubmittedAt)}
                          {fixRevision && ` • Phiên bản #${fixRevision.versionNumber}`}
                        </div>
                        {detail.fixNote && (
                          <div style={{ fontSize: 12, marginTop: 4 }}>
                            <strong>Ghi chú GV:</strong> {detail.fixNote}
                          </div>
                        )}
                        {detail.fixSupplementHtml && (
                          <div
                            style={{
                              fontSize: 12,
                              marginTop: 6,
                              padding: 8,
                              background: '#f8fafc',
                              borderRadius: 6,
                              maxHeight: 100,
                              overflowY: 'auto',
                            }}
                          >
                            {detail.fixSupplementHtml}
                          </div>
                        )}
                      </>
                    ) : (
                      <div style={{ fontSize: 12, color: 'var(--text-dim)' }}>Giảng viên chưa nộp bản sửa.</div>
                    )}
                  </div>
                </div>

                {/* Kết quả đo lại Lớp 3 */}
                {(detail.remeasureNote || detail.remeasureNewStudents != null) && (
                  <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 8, padding: 10, fontSize: 12 }}>
                    <strong>Kết quả đo lại sau sửa (nhóm học viên mới):</strong>{' '}
                    {detail.remeasureNewStudents ?? 0} học viên mới • Bối rối:{' '}
                    {detail.remeasureConfusedRatio != null
                      ? `${Math.round(Number(detail.remeasureConfusedRatio) * 100)}%`
                      : 'Chưa đủ mẫu'}
                    {detail.remeasureNote && <div style={{ marginTop: 4 }}>{detail.remeasureNote}</div>}
                  </div>
                )}

                {/* Kháng nghị nếu có */}
                {detail.appealReason && (
                  <div style={{ background: '#f5f3ff', border: '1px solid #ddd6fe', borderRadius: 8, padding: 12, fontSize: 12 }}>
                    <div style={{ fontWeight: 700, color: '#5b21b6', marginBottom: 4 }}>
                      <Scale size={13} style={{ verticalAlign: 'middle' }} /> Giải trình kháng nghị của giảng viên
                    </div>
                    <div>{detail.appealReason}</div>
                    {detail.appealDecisionNote && (
                      <div style={{ marginTop: 6, color: '#4c1d95' }}>
                        <strong>Quyết định KDV:</strong> {detail.appealDecisionNote}
                      </div>
                    )}
                  </div>
                )}

                {/* Form bình luận & hành động KDV */}
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
                    Nhận xét / Lý do quyết định (lưu vào ticket & AuditLog)
                  </label>
                  <textarea
                    rows={2}
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder="Nhập ghi chú gửi giảng viên hoặc lý do kiểm duyệt..."
                    style={{ width: '100%', padding: 8, borderRadius: 6, border: '1px solid var(--border, #cbd5e1)', fontSize: 13 }}
                  />
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {detail.status === 'PENDING_REVIEW' && (
                    <>
                      <button
                        type="button"
                        className="btn primary sm"
                        disabled={actionBusy}
                        onClick={() => handleVerify(true)}
                      >
                        <CheckCircle2 size={14} /> Xác nhận lỗi thật (hạn 90 ngày)
                      </button>
                      <button
                        type="button"
                        className="btn secondary sm"
                        disabled={actionBusy}
                        onClick={() => handleVerify(false)}
                      >
                        <XCircle size={14} /> Đánh dấu báo động giả
                      </button>
                    </>
                  )}

                  {(detail.status === 'FIX_SUBMITTED' || detail.status === 'REOPENED') && (
                    <>
                      <button
                        type="button"
                        className="btn secondary sm"
                        disabled={actionBusy}
                        onClick={handleRemeasure}
                      >
                        <RefreshCw size={14} /> Đo lại (≥10 HV mới)
                      </button>
                      <button
                        type="button"
                        className="btn primary sm"
                        disabled={actionBusy}
                        onClick={() => handleDecideFix(true)}
                      >
                        <CheckCircle2 size={14} /> Chấp nhận & Đóng ticket
                      </button>
                      <button
                        type="button"
                        className="btn danger sm"
                        disabled={actionBusy}
                        onClick={() => handleDecideFix(false)}
                      >
                        <AlertTriangle size={14} /> Mở lại (chưa đạt)
                      </button>
                    </>
                  )}

                  {detail.status === 'APPEALED' && (
                    <>
                      <button
                        type="button"
                        className="btn primary sm"
                        disabled={actionBusy}
                        onClick={() => handleResolveAppeal(true)}
                      >
                        <CheckCircle2 size={14} /> Chấp nhận kháng nghị
                      </button>
                      <button
                        type="button"
                        className="btn danger sm"
                        disabled={actionBusy}
                        onClick={() => handleResolveAppeal(false)}
                      >
                        <XCircle size={14} /> Bác bỏ kháng nghị
                      </button>
                    </>
                  )}

                  {Number(detail.escalationLevel || 1) >= 4 && (
                    <button
                      type="button"
                      className="btn danger sm"
                      disabled={actionBusy}
                      onClick={handleSuspendCourseLevel4}
                    >
                      <Ban size={14} /> Gỡ / Tạm đình chỉ khóa học (Mức 4)
                    </button>
                  )}
                </div>

                {/* Lịch sử chỉnh sửa ContentItemRevision */}
                {detail.revisions?.length > 0 && (
                  <div style={{ borderTop: '1px solid var(--border, #e2e8f0)', paddingTop: 10 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>
                      Lịch sử phiên bản nội dung ({detail.revisions.length})
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 150, overflowY: 'auto' }}>
                      {detail.revisions.map((rev) => (
                        <div
                          key={rev.id}
                          style={{ fontSize: 11, padding: '6px 8px', background: '#f8fafc', borderRadius: 6 }}
                        >
                          <strong>v{rev.versionNumber}</strong> • {vnTime(rev.createdAt)} {formatVnDate(rev.createdAt)} —{' '}
                          {rev.changeNote || 'Cập nhật bài học'}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modal timeline cảm xúc chỉ xem (chỉ trả số liệu tổng hợp & video, không ID học viên) */}
      <VideoEmotionTimelineModal
        isOpen={Boolean(timelineTicket)}
        onClose={() => setTimelineTicket(null)}
        contentItemId={timelineTicket?.contentItemId}
        lessonTitle={timelineTicket?.lessonTitle}
        initialStartSec={timelineTicket?.primaryStartSec ?? null}
        readOnly
        customLoader={timelineTicket ? () => getAdminLessonAlertTimeline(timelineTicket.id) : null}
      />
    </div>
  )
}
