import { useState, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { RULE_NAMES, parseRejectReason } from '@teacher/utils/rejectReasonParser.js'
import { auditContentItem, getCourseRejectionIssues } from '@teacher/api/moderation.js'
import {
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Info,
  ShieldAlert,
  Crosshair,
} from 'lucide-react'

const SUB_ITEM_ANCHORS = new Set(['VOCAB_WORD', 'QUESTION', 'PASSAGE'])

/**
 * ItemModerationAlertBanner — Hiển thị lỗi kiểm duyệt trực tiếp bên trong bài học đang chỉnh sửa,
 * hỗ trợ cuộn tới đúng từ vựng/câu hỏi/đoạn văn bị lỗi và nút "Thẩm định lại" tức thì.
 */
export default function ItemModerationAlertBanner({ item, course, focusRule }) {
  const [auditState, setAuditState] = useState({})
  const [searchParams, setSearchParams] = useSearchParams()
  const activeAnchorId = searchParams.get('anchorId')

  const isRejected = Boolean(course && course.status === 'REJECTED' && item)

  const { data: structuredIssues = [] } = useQuery({
    queryKey: ['teacher-rejection-issues', course?.id],
    queryFn: () => getCourseRejectionIssues(course.id).catch(() => []),
    enabled: Boolean(isRejected && course?.id),
    staleTime: 30_000,
  })

  const parsed = useMemo(() => parseRejectReason(course?.rejectReason), [course?.rejectReason])

  const itemIssues = useMemo(() => {
    if (!item) return []

    if (Array.isArray(structuredIssues) && structuredIssues.length > 0) {
      return structuredIssues
        .filter((iss) => {
          if (iss.contentItemId) return String(iss.contentItemId) === String(item.id)
          if (iss.targetId && String(iss.targetId) === String(item.id)) return true
          return false
        })
        .map((iss) => ({
          ...iss,
          ruleName: RULE_NAMES[iss.ruleId] || iss.ruleId,
          adminRequirement: iss.decision?.note || null,
        }))
    }

    if (!course?.rejectReason) return []
    const itemTitle = (item.title || '').trim().toLowerCase()
    return parsed.issues.filter((iss) => {
      if (focusRule && iss.ruleId === focusRule) return true
      if (iss.targetId && iss.targetId === item.id) return true

      const quotedMatches = iss.message.match(/'([^']+)'/g)
      if (quotedMatches) {
        const titles = quotedMatches.map((m) => m.replace(/^'|'$/g, '').trim().toLowerCase())
        if (titles.includes(itemTitle)) return true
      }

      return false
    })
  }, [structuredIssues, parsed.issues, course?.rejectReason, item, focusRule])

  if (!isRejected || itemIssues.length === 0) {
    return null
  }

  const handleAudit = async (cardKey, ruleId) => {
    setAuditState((prev) => ({
      ...prev,
      [cardKey]: { loading: true, result: null },
    }))

    try {
      const res = await auditContentItem(item.id, ruleId)
      setAuditState((prev) => ({
        ...prev,
        [cardKey]: { loading: false, result: res },
      }))
    } catch (err) {
      setAuditState((prev) => ({
        ...prev,
        [cardKey]: {
          loading: false,
          result: {
            fixed: false,
            message: err.response?.data?.message || 'Không thể kết nối đến dịch vụ thẩm định.',
          },
        },
      }))
    }
  }

  const handleLocateIssue = (iss) => {
    const next = new URLSearchParams(searchParams)
    if (iss.ruleId) next.set('focusRule', iss.ruleId)
    if (iss.anchorType) next.set('anchorType', iss.anchorType)
    if (iss.anchorId) next.set('anchorId', String(iss.anchorId))
    next.set('focusTs', String(Date.now()))
    setSearchParams(next, { replace: true })
  }

  return (
    <div
      style={{
        marginBottom: 24,
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
      }}
    >
      <div
        style={{
          padding: '14px 18px',
          background: 'linear-gradient(135deg, #fff7ed 0%, #fef2f2 100%)',
          border: '1px solid #fecaca',
          borderRadius: 12,
          boxShadow: '0 2px 8px rgba(239, 68, 68, 0.08)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: 8,
              background: '#fee2e2',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#dc2626',
              flexShrink: 0,
            }}
          >
            <ShieldAlert size={18} />
          </div>
          <div>
            <h4 style={{ margin: 0, fontSize: 14.5, fontWeight: 700, color: '#991b1b' }}>
              Bài học này có {itemIssues.length} yêu cầu chỉnh sửa từ Quản trị viên
            </h4>
            <div style={{ fontSize: 12.5, color: '#7f1d1d', marginTop: 2 }}>
              Sau khi chỉnh sửa nội dung bài học, bạn có thể nhấn <strong>"Thẩm định lại"</strong> để hệ thống kiểm tra ngay lập tức.
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {itemIssues.map((iss, idx) => {
            const cardKey = iss.issueKey || `${iss.ruleId}:${idx}`
            const state = auditState[cardKey] || {}
            const isAuditing = state.loading
            const result = state.result
            const isFixed = result?.fixed
            const hasSubAnchor = SUB_ITEM_ANCHORS.has((iss.anchorType || '').toUpperCase()) && Boolean(iss.anchorId)
            const isActiveTarget = hasSubAnchor && activeAnchorId && String(activeAnchorId) === String(iss.anchorId)

            return (
              <div
                key={cardKey}
                style={{
                  padding: '12px 14px',
                  borderRadius: 10,
                  background: isFixed ? '#f0fdf4' : '#ffffff',
                  border: `1px solid ${isFixed ? '#bbf7d0' : isActiveTarget ? '#ef4444' : '#fed7aa'}`,
                  boxShadow: isActiveTarget ? '0 0 0 2px rgba(239, 68, 68, 0.14)' : '0 1px 3px rgba(0, 0, 0, 0.04)',
                  transition: 'all 0.2s ease',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    marginBottom: 6,
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        color: isFixed ? '#16a34a' : '#dc2626',
                        background: isFixed ? '#dcfce7' : '#fef2f2',
                        border: `1px solid ${isFixed ? '#bbf7d0' : '#fecaca'}`,
                        padding: '2px 7px',
                        borderRadius: 4,
                      }}
                    >
                      {iss.ruleId}
                    </span>
                    <span style={{ fontSize: 13, fontWeight: 700, color: '#1e293b' }}>
                      {iss.ruleName}
                    </span>
                  </div>

                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    {hasSubAnchor && (
                      <button
                        type="button"
                        onClick={() => handleLocateIssue(iss)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          padding: '5px 10px',
                          fontSize: 12,
                          fontWeight: 600,
                          color: '#b45309',
                          background: '#fffbeb',
                          border: '1px solid #fde68a',
                          borderRadius: 6,
                          cursor: 'pointer',
                        }}
                        title="Cuộn thẳng tới vị trí cần sửa bên dưới"
                      >
                        <Crosshair size={13} />
                        <span>{iss.anchorLabel ? `Tới ${iss.anchorLabel}` : 'Tới vị trí'}</span>
                      </button>
                    )}

                    {/* Nút Thẩm định lại */}
                    <button
                      type="button"
                      onClick={() => handleAudit(cardKey, iss.ruleId)}
                      disabled={isAuditing}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        padding: '5px 12px',
                        fontSize: 12,
                        fontWeight: 600,
                        color: isFixed ? '#16a34a' : '#0284c7',
                        background: isFixed ? '#dcfce7' : '#f0f9ff',
                        border: `1px solid ${isFixed ? '#86efac' : '#bae6fd'}`,
                        borderRadius: 6,
                        cursor: isAuditing ? 'not-allowed' : 'pointer',
                        transition: 'all 0.15s ease',
                      }}
                      title="Chạy kiểm duyệt tự động để kiểm tra xem lỗi này đã được sửa chưa"
                    >
                      <RefreshCw
                        size={13}
                        style={{
                          animation: isAuditing ? 'spin 1s linear infinite' : 'none',
                        }}
                      />
                      <span>{isAuditing ? 'Đang thẩm định...' : isFixed ? 'Kiểm tra lại' : 'Thẩm định lại lỗi này'}</span>
                    </button>
                  </div>
                </div>

                {/* Thông điệp lỗi hệ thống */}
                <div style={{ fontSize: 13, color: '#334155', lineHeight: 1.5, marginBottom: 6 }}>
                  {iss.message}
                </div>

                {/* Ghi chú yêu cầu của admin */}
                {iss.adminRequirement && (
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: '4px 10px',
                      background: '#fffbeb',
                      border: '1px solid #fde68a',
                      borderRadius: 6,
                      fontSize: 12,
                      color: '#92400e',
                      fontWeight: 500,
                      marginBottom: result ? 8 : 0,
                    }}
                  >
                    <Info size={13} style={{ flexShrink: 0 }} />
                    <span><strong>Yêu cầu từ Quản trị viên:</strong> {iss.adminRequirement}</span>
                  </div>
                )}

                {/* Kết quả thẩm định sau khi bấm nút */}
                {result && (
                  <div
                    style={{
                      marginTop: 8,
                      padding: '10px 12px',
                      borderRadius: 8,
                      background: isFixed ? '#dcfce7' : '#fee2e2',
                      border: `1px solid ${isFixed ? '#86efac' : '#fca5a5'}`,
                      color: isFixed ? '#15803d' : '#991b1b',
                      fontSize: 12.5,
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 8,
                    }}
                  >
                    {isFixed ? (
                      <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 1, color: '#16a34a' }} />
                    ) : (
                      <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 1, color: '#dc2626' }} />
                    )}
                    <div>
                      <div style={{ fontWeight: 600 }}>{result.message}</div>
                      {result.suggestion && !isFixed && (
                        <div style={{ fontSize: 12, marginTop: 2, opacity: 0.9 }}>
                          Gợi ý khắc phục: {result.suggestion}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
