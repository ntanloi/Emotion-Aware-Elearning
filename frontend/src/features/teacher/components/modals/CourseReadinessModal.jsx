import { useState, useEffect, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { getCourseReadiness } from '@teacher/api/teacher.js'
import { useSubmitCourse } from '@teacher/hooks/useTeacherCourses.js'
import { listContentItems } from '@shared/api/contentItems.js'
import { getCourse, getCourseSections } from '@shared/api/courses.js'
import { getVisibleStandardSections } from '@shared/utils/courseSections.js'
import {
  resolveReadinessJumpTarget,
  resolveSectionContinueTarget,
  resolveBlockerSectionCode,
  filterVisibleReadinessSections,
} from '@teacher/utils/rejectReasonParser.js'
import {
  X,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ArrowRight,
  RefreshCw,
  Send,
  PlusCircle,
  Info,
  Check,
  BookOpen,
} from 'lucide-react'
import CourseRulesModal from '@teacher/components/modals/CourseRulesModal.jsx'

// Định nghĩa tiêu chuẩn số lượng tối thiểu cho từng phần theo chuẩn kiểm định TOEIC
const SECTION_STANDARDS = {
  VOCAB: {
    name: 'Từ vựng (Vocabulary)',
    badge: 'Từ vựng',
    minText: 'Tối thiểu 50 từ vựng',
    desc: 'Mỗi từ cần có nghĩa tiếng Việt và ví dụ minh họa rõ ràng.',
    targetItems: [{ label: 'Số từ vựng không trùng', min: 50, unit: 'từ' }]
  },
  GRAMMAR: {
    name: 'Ngữ pháp (Grammar)',
    badge: 'Ngữ pháp',
    minText: 'Tối thiểu 8 chủ điểm ngữ pháp',
    desc: 'Mỗi bài lý thuyết tối thiểu 800 ký tự giải thích cấu trúc và cách dùng.',
    targetItems: [{ label: 'Chủ điểm ngữ pháp', min: 8, unit: 'chủ điểm' }]
  },
  PART1: {
    name: 'Part 1 - Mô tả tranh (Photographs)',
    badge: 'Part 1',
    minText: '1 video bài giảng + tối thiểu 6 câu hỏi',
    desc: 'Mỗi câu hỏi có ảnh minh họa rõ nét, audio chuẩn và 4 lựa chọn A-B-C-D.',
    targetItems: [
      { label: 'Video bài giảng', min: 1, unit: 'video' },
      { label: 'Câu hỏi mô tả tranh', min: 6, unit: 'câu' }
    ]
  },
  PART2: {
    name: 'Part 2 - Hỏi đáp (Question - Response)',
    badge: 'Part 2',
    minText: '1 video bài giảng + tối thiểu 25 câu hỏi',
    desc: 'Mỗi câu có audio phát âm chuẩn và 3 lựa chọn đáp án A-B-C.',
    targetItems: [
      { label: 'Video bài giảng', min: 1, unit: 'video' },
      { label: 'Câu hỏi hỏi - đáp', min: 25, unit: 'câu' }
    ]
  },
  PART3: {
    name: 'Part 3 - Hội thoại (Conversations)',
    badge: 'Part 3',
    minText: '1 video bài giảng + tối thiểu 39 câu hỏi',
    desc: '13 đoạn hội thoại (mỗi đoạn 3 câu), kèm audio và lời thoại.',
    targetItems: [
      { label: 'Video bài giảng', min: 1, unit: 'video' },
      { label: 'Câu hỏi hội thoại', min: 39, unit: 'câu' }
    ]
  },
  PART4: {
    name: 'Part 4 - Bài nói ngắn (Short Talks)',
    badge: 'Part 4',
    minText: '1 video bài giảng + tối thiểu 30 câu hỏi',
    desc: '10 bài nói độc thoại (mỗi bài 3 câu), kèm audio và lời thoại.',
    targetItems: [
      { label: 'Video bài giảng', min: 1, unit: 'video' },
      { label: 'Câu hỏi bài nói', min: 30, unit: 'câu' }
    ]
  },
  PART5: {
    name: 'Part 5 - Hoàn thành câu (Incomplete Sentences)',
    badge: 'Part 5',
    minText: '1 video bài giảng + tối thiểu 30 câu hỏi',
    desc: 'Các câu hỏi ngữ pháp hoặc từ vựng điền khuyết với 4 đáp án.',
    targetItems: [
      { label: 'Video bài giảng', min: 1, unit: 'video' },
      { label: 'Câu hỏi trắc nghiệm', min: 30, unit: 'câu' }
    ]
  },
  PART6: {
    name: 'Part 6 - Điền đoạn văn (Text Completion)',
    badge: 'Part 6',
    minText: '1 video bài giảng + tối thiểu 16 câu hỏi',
    desc: '4 đoạn văn hoàn chỉnh (mỗi đoạn 4 ô trống điền từ).',
    targetItems: [
      { label: 'Video bài giảng', min: 1, unit: 'video' },
      { label: 'Câu hỏi điền đoạn văn', min: 16, unit: 'câu' }
    ]
  },
  PART7: {
    name: 'Part 7 - Đọc hiểu (Reading Comprehension)',
    badge: 'Part 7',
    minText: '1 video bài giảng + tối thiểu 54 câu hỏi',
    desc: 'Đoạn văn đơn và đoạn văn kép kèm các câu hỏi đọc hiểu chuyên sâu.',
    targetItems: [
      { label: 'Video bài giảng', min: 1, unit: 'video' },
      { label: 'Câu hỏi đọc hiểu', min: 54, unit: 'câu' }
    ]
  },
  DICTATION: {
    name: 'Chép chính tả (Dictation)',
    badge: 'Dictation',
    minText: 'Tối thiểu 10 câu chép chính tả',
    desc: 'Mỗi câu có file âm thanh giọng đọc chuẩn và văn bản mẫu để hệ thống chấm điểm.',
    targetItems: [{ label: 'Câu chính tả có âm thanh', min: 10, unit: 'câu' }]
  }
}

export default function CourseReadinessModal({ isOpen, onClose, courseId, onSubmitted }) {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [data, setData] = useState(null)
  const [contentItems, setContentItems] = useState([])
  const [activeSectionCodes, setActiveSectionCodes] = useState([])
  const [courseProfile, setCourseProfile] = useState('TOPIC')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [filterTab, setFilterTab] = useState('ALL') // 'ALL' | 'IN_PROGRESS' | 'PASSED'
  const [resultModal, setResultModal] = useState(null) // { type: 'SUCCESS' | 'ERROR', title: string, message: string }
  const [rulesOpen, setRulesOpen] = useState(false)

  const submitCourse = useSubmitCourse()

  const loadReadiness = async () => {
    if (!courseId) return
    try {
      setLoading(true)
      setError(null)
      const [res, items, sectionsList, courseInfo] = await Promise.all([
        getCourseReadiness(courseId),
        listContentItems(courseId).catch(() => []),
        getCourseSections(courseId).catch(() => []),
        getCourse(courseId).catch(() => null),
      ])
      setData(res)
      if (res) {
        qc.setQueryData(['course-readiness', courseId], res)
      }
      if (Array.isArray(items)) {
        setContentItems(items)
      }
      if (Array.isArray(sectionsList)) {
        setActiveSectionCodes(sectionsList)
      }
      if (courseInfo?.profile) {
        setCourseProfile(courseInfo.profile)
      }
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Không thể tải dữ liệu kiểm tra')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (isOpen) {
      loadReadiness()
      setResultModal(null)
      setRulesOpen(false)
    }
  }, [isOpen, courseId])

  const handleConfirmSubmit = () => {
    if (!data?.canSubmit) return
    submitCourse.mutate(courseId, {
      onSuccess: () => {
        setResultModal({
          type: 'SUCCESS',
          title: 'Gửi duyệt thành công!',
          message: 'Khóa học đã được gửi tới Ban Quản trị để kiểm duyệt nội dung. Trạng thái khóa học hiện là Chờ duyệt.'
        })
        if (onSubmitted) onSubmitted()
      },
      onError: (err) => {
        const msg = err?.response?.data?.message || err?.response?.data?.error || err?.message || 'Gửi duyệt thất bại'
        setResultModal({
          type: 'ERROR',
          title: 'Không thể gửi duyệt',
          message: msg
        })
        loadReadiness()
      },
    })
  }

  const navigateToTarget = (target) => {
    if (!target?.jumpTo) return
    onClose()
    navigate(target.jumpTo)
  }

  const handleJump = (url, issue = null) => {
    const target = resolveReadinessJumpTarget(url, issue, courseId, contentItems)
    navigateToTarget(target)
  }

  // Chỉ hiển thị các phần/Part hiện có trong khóa học (tự cập nhật khi thêm/xóa nội dung)
  const visibleSections = useMemo(() => {
    if (!data?.sections) return []
    const profileCodes = getVisibleStandardSections(courseProfile, activeSectionCodes).map((s) => s.code)
    return filterVisibleReadinessSections(
      data.sections,
      activeSectionCodes,
      data.blockers,
      contentItems,
      courseProfile,
      profileCodes
    )
  }, [data?.sections, data?.blockers, activeSectionCodes, contentItems, courseProfile])

  // Gom blocker vào từng Part tương ứng; chỉ giữ blocker cấp khóa học (nếu có) ở trên
  const { blockersBySection, courseBlockers } = useMemo(() => {
    const bySec = {}
    const general = []
    const visibleCodeSet = new Set(visibleSections.map((s) => (s.code || '').toUpperCase()))

    ;(data?.blockers || []).forEach((b) => {
      const secCode = resolveBlockerSectionCode(b, contentItems)
      if (secCode && visibleCodeSet.has(secCode)) {
        if (!bySec[secCode]) bySec[secCode] = []
        bySec[secCode].push(b)
      } else {
        general.push(b)
      }
    })

    return { blockersBySection: bySec, courseBlockers: general }
  }, [data?.blockers, visibleSections, contentItems])

  // Phân tích trạng thái các section hiện có trong khóa học
  const sectionStats = useMemo(() => {
    let passed = 0
    let blocked = 0
    let notOpen = 0
    visibleSections.forEach((s) => {
      const hasSectionBlocker = (blockersBySection[(s.code || '').toUpperCase()] || []).length > 0
      if (s.status === 'PASSED' && !hasSectionBlocker) passed++
      else if (s.status === 'BLOCKED' || hasSectionBlocker) blocked++
      else notOpen++
    })
    return { passed, blocked, notOpen, total: visibleSections.length }
  }, [visibleSections, blockersBySection])

  useEffect(() => {
    if (filterTab === 'IN_PROGRESS' && sectionStats.blocked === 0) {
      setFilterTab('ALL')
    } else if (filterTab === 'PASSED' && sectionStats.passed === 0) {
      setFilterTab('ALL')
    }
  }, [filterTab, sectionStats.blocked, sectionStats.passed])

  // Lọc danh sách section theo tab
  const filteredSections = useMemo(() => {
    if (filterTab === 'IN_PROGRESS') {
      return visibleSections.filter((s) => {
        const hasBlocker = (blockersBySection[(s.code || '').toUpperCase()] || []).length > 0
        return s.status === 'BLOCKED' || hasBlocker
      })
    }
    if (filterTab === 'PASSED') {
      return visibleSections.filter((s) => {
        const hasBlocker = (blockersBySection[(s.code || '').toUpperCase()] || []).length > 0
        return s.status === 'PASSED' && !hasBlocker
      })
    }
    return visibleSections
  }, [visibleSections, blockersBySection, filterTab])

  if (!isOpen) return null

  return createPortal(
    <div className="modal-overlay" style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      background: 'rgba(0, 0, 0, 0.65)', zIndex: 99999,
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16
    }}>
      <div className="card" style={{
        maxWidth: 780, width: '100%', maxHeight: '92vh',
        display: 'flex', flexDirection: 'column', padding: 0, overflow: 'hidden',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
        position: 'relative', zIndex: 100000
      }}>
        {/* Header */}
        <div style={{
          padding: '16px 22px', borderBottom: '1px solid var(--border)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          background: 'var(--surface-1)'
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0, color: 'var(--text)' }}>
                Điều kiện gửi duyệt khóa học
              </h2>
            </div>
            <div className="text-dim" style={{ fontSize: 14, marginTop: 3 }}>
              Hệ thống rà soát tự động theo tiêu chuẩn bảo đảm chất lượng TOEIC
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              onClick={() => setRulesOpen(true)}
              title="Xem quy tắc soạn khóa học"
              style={{
                display: 'flex', alignItems: 'center', gap: 6,
                padding: '6px 12px', fontSize: 14, fontWeight: 500,
                background: 'var(--surface-2)', color: 'var(--text)', border: '1px solid var(--border)',
                borderRadius: 6, cursor: 'pointer',
                transition: 'all 0.15s ease'
              }}
            >
              <BookOpen size={14} />
              <span>Quy tắc</span>
            </button>
            <button
              type="button"
              onClick={loadReadiness}
              disabled={loading}
              title="Kiểm tra lại dữ liệu"
              style={{
                display: 'flex', alignItems: 'center', gap: 6,
                padding: '6px 12px', fontSize: 14, fontWeight: 500,
                background: 'var(--surface-2)', color: 'var(--text)', border: '1px solid var(--border)',
                borderRadius: 6, cursor: loading ? 'not-allowed' : 'pointer',
                transition: 'all 0.15s ease'
              }}
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              <span>Làm mới</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              title="Đóng"
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                width: 32, height: 32, padding: 0,
                background: 'var(--bg)', color: 'var(--text-muted)', border: '1px solid var(--border)',
                borderRadius: 6, cursor: 'pointer',
                transition: 'all 0.15s ease'
              }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div style={{ padding: '20px 22px', overflowY: 'auto', flex: 1 }}>
          {loading ? (
            <div style={{ textAlign: 'center', padding: '50px 0' }}>
              <RefreshCw size={28} className="animate-spin text-dim" style={{ margin: '0 auto 12px' }} />
              <div className="text-dim" style={{ fontSize: 14 }}>Đang kiểm tra các điều kiện gửi duyệt...</div>
            </div>
          ) : error ? (
            <div style={{
              padding: 16, background: 'var(--bad-soft)', color: 'var(--bad)', borderRadius: 8,
              display: 'flex', alignItems: 'center', gap: 12
            }}>
              <XCircle size={22} style={{ flexShrink: 0 }} />
              <div style={{ fontSize: 14 }}>{error}</div>
            </div>
          ) : (
            <>
              {/* Thẻ trạng thái & Hướng dẫn cốt lõi cho giáo viên */}
              <div style={{
                padding: '14px 16px', borderRadius: 10, marginBottom: 18,
                background: data.canSubmit ? '#ecfdf5' : '#f0f9ff',
                border: `1px solid ${data.canSubmit ? '#a7f3d0' : '#bae6fd'}`,
                display: 'flex', alignItems: 'flex-start', gap: 12
              }}>
                {data.canSubmit ? (
                  <CheckCircle2 size={22} color='#059669' style={{ flexShrink: 0, marginTop: 2 }} />
                ) : (
                  <Info size={22} color='#0284c7' style={{ flexShrink: 0, marginTop: 2 }} />
                )}
                <div style={{ flex: 1 }}>
                  <div style={{
                    fontWeight: 700, fontSize: 14,
                    color: data.canSubmit ? '#047857' : '#0369a1'
                  }}>
                    {data.canSubmit
                      ? 'Khóa học đã đủ điều kiện gửi duyệt!'
                      : 'Chưa đủ điều kiện gửi duyệt'}
                  </div>

                  {data.canSubmit ? (
                    <div style={{ fontSize: 13.5, marginTop: 4, color: '#065f46', lineHeight: 1.5 }}>
                      Khóa học của bạn đã thỏa mãn toàn bộ tiêu chuẩn kiểm định cơ bản. Bạn có thể nhấn nút <strong>Gửi duyệt ngay</strong> ở góc dưới để Quản trị viên thẩm định nội dung.
                    </div>
                  ) : (
                    <div style={{ fontSize: 13.5, marginTop: 4, color: '#0c4a6e', lineHeight: 1.5 }}>
                      <strong>Quy tắc gửi duyệt đơn giản:</strong> Khóa học <u>không bắt buộc</u> phải soạn đủ cả 10 phần TOEIC. Bạn chỉ cần hoàn thiện đạt chuẩn <strong>ít nhất 1 phần nội dung</strong> trong khóa học là đã có thể gửi duyệt ngay!
                    </div>
                  )}
                </div>
              </div>

              {/* Chỉ hiện thông báo chung cấp khóa học (tiêu đề, mô tả, ảnh bìa, khóa học rỗng...) ở trên nếu có */}
              {courseBlockers.length > 0 && (
                <div style={{ marginBottom: 18 }}>
                  <div style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    marginBottom: 8
                  }}>
                    <div style={{ fontWeight: 700, fontSize: 13.5, color: '#b45309', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <AlertTriangle size={15} />
                      <span>Thông tin khóa học cần hoàn thiện ({courseBlockers.length}):</span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {courseBlockers.map((b, idx) => {
                      const target = resolveReadinessJumpTarget(b.jumpTo, b, courseId, contentItems)
                      return (
                        <div key={idx} style={{
                          padding: '11px 14px', borderRadius: 8, background: '#fff7ed',
                          border: '1px solid #fed7aa', display: 'flex', alignItems: 'center',
                          justifyContent: 'space-between', gap: 12, flexWrap: 'wrap'
                        }}>
                          <div style={{ fontSize: 13.5, color: '#9a3412', lineHeight: 1.45, flex: '1 1 240px' }}>
                            <div style={{ fontWeight: 600 }}>{b.message}</div>
                            {b.suggestion && (
                              <div style={{ fontSize: 12.5, marginTop: 3, color: '#7c2d12' }}>
                                Hướng dẫn: {b.suggestion}
                              </div>
                            )}
                          </div>
                          {target?.jumpTo && (
                            <button
                              type="button"
                              title={target.jumpLabel || 'Đi tới vị trí cần sửa'}
                              style={{
                                display: 'inline-flex', alignItems: 'center', gap: 4,
                                padding: '7px 14px', fontSize: 12.5, fontWeight: 600, flexShrink: 0,
                                background: '#c2410c', color: '#ffffff', border: 'none',
                                borderRadius: 6, cursor: 'pointer',
                                boxShadow: '0 1px 2px rgba(194, 65, 12, 0.25)',
                                transition: 'all 0.15s ease'
                              }}
                              onClick={() => handleJump(b.jumpTo, b)}
                            >
                              <span>Sửa ngay</span>
                              <ArrowRight size={13} />
                            </button>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Bảng chi tiết từng phần đang có trong khóa học (kèm cảnh báo cần sửa ngay trong thẻ phần đó) */}
              <div>
                <div style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  flexWrap: 'wrap', gap: 8, marginBottom: 12
                }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--text)' }}>
                      Tiến độ &amp; Tiêu chuẩn các phần trong khóa học:
                    </div>
                    <div className="text-dim" style={{ fontSize: 12.5, marginTop: 2 }}>
                      {sectionStats.total > 0 ? (
                        <>
                          Đã đạt chuẩn:{' '}
                          <strong style={{ color: sectionStats.passed > 0 ? '#15803d' : '#0f172a' }}>
                            {sectionStats.passed} / {sectionStats.total}
                          </strong>{' '}
                          phần
                          {sectionStats.passed === 0 && ' (Cần đạt tối thiểu 1 phần)'}
                        </>
                      ) : (
                        'Chưa có phần nội dung nào được thêm vào khóa học'
                      )}
                    </div>
                  </div>

                  {/* Filter tabs */}
                  {sectionStats.total > 0 && (
                    <div style={{
                      display: 'flex', gap: 4, background: '#f1f5f9',
                      padding: 3, borderRadius: 8, border: '1px solid #e2e8f0'
                    }}>
                      <button
                        type="button"
                        style={{
                          padding: '5px 12px', fontSize: 12, border: 'none', borderRadius: 6,
                          background: filterTab === 'ALL' ? '#ffffff' : 'transparent',
                          color: filterTab === 'ALL' ? '#0f172a' : '#64748b',
                          fontWeight: filterTab === 'ALL' ? 700 : 500,
                          cursor: 'pointer',
                          boxShadow: filterTab === 'ALL' ? '0 1px 2px rgba(0,0,0,0.08)' : 'none',
                          transition: 'all 0.15s ease'
                        }}
                        onClick={() => setFilterTab('ALL')}
                      >
                        Tất cả ({sectionStats.total})
                      </button>
                      {sectionStats.blocked > 0 && (
                        <button
                          type="button"
                          style={{
                            padding: '5px 12px', fontSize: 12, border: 'none', borderRadius: 6,
                            background: filterTab === 'IN_PROGRESS' ? '#ffffff' : 'transparent',
                            color: '#b45309',
                            fontWeight: filterTab === 'IN_PROGRESS' ? 700 : 500,
                            cursor: 'pointer',
                            boxShadow: filterTab === 'IN_PROGRESS' ? '0 1px 2px rgba(0,0,0,0.08)' : 'none',
                            transition: 'all 0.15s ease'
                          }}
                          onClick={() => setFilterTab('IN_PROGRESS')}
                        >
                          Cần bổ sung ({sectionStats.blocked})
                        </button>
                      )}
                      {sectionStats.passed > 0 && (
                        <button
                          type="button"
                          style={{
                            padding: '5px 12px', fontSize: 12, border: 'none', borderRadius: 6,
                            background: filterTab === 'PASSED' ? '#ffffff' : 'transparent',
                            color: '#15803d',
                            fontWeight: filterTab === 'PASSED' ? 700 : 500,
                            cursor: 'pointer',
                            boxShadow: filterTab === 'PASSED' ? '0 1px 2px rgba(0,0,0,0.08)' : 'none',
                            transition: 'all 0.15s ease'
                          }}
                          onClick={() => setFilterTab('PASSED')}
                        >
                          Đạt chuẩn ({sectionStats.passed})
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Danh sách thẻ Section */}
                {sectionStats.total === 0 ? (
                  <div style={{
                    padding: '24px 18px',
                    borderRadius: 10,
                    border: '1px dashed #cbd5e1',
                    background: '#f8fafc',
                    textAlign: 'center',
                  }}>
                    <div style={{ fontSize: 14, fontWeight: 600, color: '#0f172a', marginBottom: 6 }}>
                      Khóa học hiện chưa có phần nội dung nào
                    </div>
                    <div style={{ fontSize: 13, color: '#64748b', lineHeight: 1.5, maxWidth: 460, margin: '0 auto 14px' }}>
                      Hãy bấm <strong>&ldquo;+ Thêm nội dung khóa học&rdquo;</strong> ở thanh bên trái để thêm Từ vựng, Ngữ pháp hoặc các Part TOEIC bạn muốn giảng dạy.
                    </div>
                    <button
                      type="button"
                      style={{
                        display: 'inline-flex', alignItems: 'center', gap: 6,
                        padding: '8px 16px', fontSize: 13, fontWeight: 600,
                        background: '#2563eb', color: '#ffffff', border: 'none',
                        borderRadius: 8, cursor: 'pointer',
                      }}
                      onClick={() => handleJump(`/teacher/courses/${courseId}/content`)}
                    >
                      <PlusCircle size={15} />
                      <span>Đi tới nội dung khóa học</span>
                    </button>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {filteredSections.map((sec) => {
                      const standard = SECTION_STANDARDS[sec.code] || {
                        name: sec.label || sec.code,
                        badge: sec.code,
                        minText: 'Xem yêu cầu chi tiết',
                        desc: '',
                        targetItems: []
                      }

                      const secBlockers = blockersBySection[(sec.code || '').toUpperCase()] || []
                      const isPassed = sec.status === 'PASSED' && secBlockers.length === 0
                      const isBlocked = sec.status === 'BLOCKED' || secBlockers.length > 0
                      const isNotOpen = !isPassed && !isBlocked
                      const hasReqs = sec.requirements && sec.requirements.length > 0

                      return (
                        <div
                          key={sec.code}
                          style={{
                            padding: '14px 16px',
                            borderRadius: 10,
                            border: `1px solid ${
                              isPassed ? '#86efac' : isBlocked ? '#fcd34d' : '#e2e8f0'
                            }`,
                            borderLeft: isBlocked
                              ? '4px solid #f59e0b'
                              : isPassed
                              ? '4px solid #16a34a'
                              : '1px solid #e2e8f0',
                            background: isPassed ? '#f0fdf4' : '#ffffff',
                            transition: 'all 0.15s ease'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                            <div style={{ flex: '1 1 240px', minWidth: 0 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                <span style={{ fontWeight: 700, fontSize: 14.5, color: '#0f172a' }}>
                                  {standard.name}
                                </span>
                                {isPassed && (
                                  <span style={{
                                    fontSize: 12, padding: '2px 8px', borderRadius: 6,
                                    background: '#dcfce7', color: '#15803d', fontWeight: 600,
                                    display: 'inline-flex', alignItems: 'center', gap: 3
                                  }}>
                                    <Check size={11} /> Đạt chuẩn
                                  </span>
                                )}
                                {isBlocked && (
                                  <span style={{
                                    fontSize: 12, padding: '2px 8px', borderRadius: 6,
                                    background: '#fef3c7', color: '#b45309', fontWeight: 600
                                  }}>
                                    Cần bổ sung
                                  </span>
                                )}
                                {isNotOpen && (
                                  <span style={{
                                    fontSize: 12, padding: '2px 8px', borderRadius: 6,
                                    background: '#f1f5f9', color: '#475569', fontWeight: 500
                                  }}>
                                    Chưa soạn
                                  </span>
                                )}
                              </div>

                              {/* Chuẩn tối thiểu cần đạt */}
                              <div style={{ fontSize: 12.5, color: '#64748b', marginTop: 4, lineHeight: 1.45 }}>
                                <span style={{ fontWeight: 600, color: '#334155' }}>Chuẩn tối thiểu: </span>
                                <span style={{ color: '#2563eb', fontWeight: 600 }}>{standard.minText}</span>
                                {standard.desc && <span style={{ marginLeft: 4 }}>— {standard.desc}</span>}
                              </div>
                            </div>

                            {/* Nút hành động trực tiếp */}
                            <div style={{ flexShrink: 0 }}>
                              {isNotOpen && (
                                <button
                                  type="button"
                                  style={{
                                    display: 'inline-flex', alignItems: 'center', gap: 5,
                                    padding: '6px 14px', fontSize: 12.5, fontWeight: 600,
                                    background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe',
                                    borderRadius: 6, cursor: 'pointer',
                                    transition: 'all 0.15s ease'
                                  }}
                                  onClick={() => handleJump(`/teacher/courses/${courseId}/content?section=${sec.code}`)}
                                >
                                  <PlusCircle size={14} color='#1d4ed8' />
                                  <span>Bắt đầu soạn</span>
                                </button>
                              )}
                              {isBlocked && (() => {
                                const continueTarget = resolveSectionContinueTarget(sec, data?.blockers, courseId, contentItems)
                                return (
                                  <button
                                    type="button"
                                    title={continueTarget.jumpLabel || `Tiếp tục soạn mục ${standard.name}`}
                                    style={{
                                      display: 'inline-flex', alignItems: 'center', gap: 5,
                                      padding: '6px 14px', fontSize: 12.5, fontWeight: 600,
                                      background: '#ffffff', color: '#1e293b', border: '1px solid #cbd5e1',
                                      borderRadius: 6, cursor: 'pointer',
                                      transition: 'all 0.15s ease'
                                    }}
                                    onClick={() => navigateToTarget(continueTarget)}
                                  >
                                    <span>Tiếp tục soạn</span>
                                    <ArrowRight size={14} />
                                  </button>
                                )
                              })()}
                              {isPassed && (
                                <button
                                  type="button"
                                  style={{
                                    display: 'inline-flex', alignItems: 'center', gap: 5,
                                    padding: '6px 14px', fontSize: 12.5, fontWeight: 600,
                                    background: '#ffffff', color: '#15803d', border: '1px solid #86efac',
                                    borderRadius: 6, cursor: 'pointer',
                                    transition: 'all 0.15s ease'
                                  }}
                                  onClick={() => handleJump(`/teacher/courses/${courseId}/content?section=${sec.code}`)}
                                >
                                  <span>Xem lại</span>
                                  <ArrowRight size={14} />
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Chi tiết tiến độ số lượng thực tế */}
                          {hasReqs && (
                            <div style={{
                              marginTop: 10, paddingTop: 10, borderTop: '1px solid rgba(15, 23, 42, 0.06)',
                              display: 'flex', flexDirection: 'column', gap: 6
                            }}>
                              {sec.requirements.map((req, rIdx) => {
                                const remaining = Math.max(0, req.required - req.actual)
                                const reqTarget = req.jumpTo
                                  ? resolveReadinessJumpTarget(
                                      req.jumpTo,
                                      { targetType: 'SECTION', targetId: sec.code, reqKey: req.key, message: req.label },
                                      courseId,
                                      contentItems
                                    )
                                  : null
                                return (
                                  <div
                                    key={rIdx}
                                    role={reqTarget?.jumpTo ? 'button' : undefined}
                                    tabIndex={reqTarget?.jumpTo ? 0 : undefined}
                                    title={reqTarget?.jumpLabel || undefined}
                                    onClick={reqTarget?.jumpTo ? () => navigateToTarget(reqTarget) : undefined}
                                    onKeyDown={reqTarget?.jumpTo ? (e) => {
                                      if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault()
                                        navigateToTarget(reqTarget)
                                      }
                                    } : undefined}
                                    style={{
                                      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                      gap: 8,
                                      fontSize: 12.5,
                                      color: req.met ? '#15803d' : '#b45309',
                                      padding: reqTarget?.jumpTo ? '4px 6px' : 0,
                                      borderRadius: 6,
                                      cursor: reqTarget?.jumpTo ? 'pointer' : 'default',
                                      transition: 'background 0.15s ease',
                                    }}
                                  >
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                      {req.met ? (
                                        <CheckCircle2 size={14} color='#16a34a' />
                                      ) : (
                                        <AlertTriangle size={14} color='#d97706' />
                                      )}
                                      <span style={{ fontWeight: req.met ? 500 : 600, color: '#1e293b' }}>
                                        {req.label}
                                      </span>
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                                      <span style={{ fontWeight: 700, color: req.met ? '#15803d' : '#b45309' }}>
                                        {req.actual} / {req.required}
                                      </span>
                                      {!req.met && remaining > 0 && (
                                        <span style={{
                                          fontSize: 11.5, padding: '1px 7px', borderRadius: 4,
                                          background: '#fef3c7', color: '#92400e', fontWeight: 600
                                        }}>
                                          Còn thiếu {remaining}
                                        </span>
                                      )}
                                      {req.met && (
                                        <span style={{ fontSize: 12, color: '#15803d', fontWeight: 600 }}>
                                          (Đủ)
                                        </span>
                                      )}
                                      {reqTarget?.jumpTo && (
                                        <ArrowRight size={12} style={{ flexShrink: 0, opacity: 0.7 }} />
                                      )}
                                    </div>
                                  </div>
                                )
                              })}
                            </div>
                          )}

                          {/* Đem các cảnh báo cần khắc phục của riêng phần này vào ngay bên trong thẻ phần */}
                          {secBlockers.length > 0 && (
                            <div style={{
                              marginTop: 10,
                              display: 'flex',
                              flexDirection: 'column',
                              gap: 8,
                            }}>
                              {secBlockers.map((b, bIdx) => {
                                const target = resolveReadinessJumpTarget(b.jumpTo, b, courseId, contentItems)
                                return (
                                  <div
                                    key={bIdx}
                                    style={{
                                      padding: '10px 12px',
                                      borderRadius: 8,
                                      background: '#fff7ed',
                                      border: '1px solid #fed7aa',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'space-between',
                                      gap: 12,
                                      flexWrap: 'wrap',
                                    }}
                                  >
                                    <div style={{ fontSize: 13, color: '#9a3412', lineHeight: 1.45, flex: '1 1 240px' }}>
                                      <div style={{ fontWeight: 600 }}>{b.message}</div>
                                      {b.suggestion && (
                                        <div style={{ fontSize: 12, marginTop: 3, color: '#7c2d12' }}>
                                          Hướng dẫn: {b.suggestion}
                                        </div>
                                      )}
                                    </div>
                                    {target?.jumpTo && (
                                      <button
                                        type="button"
                                        title={target.jumpLabel || 'Đi tới vị trí cần sửa'}
                                        style={{
                                          display: 'inline-flex', alignItems: 'center', gap: 4,
                                          padding: '6px 13px', fontSize: 12, fontWeight: 600, flexShrink: 0,
                                          background: '#c2410c', color: '#ffffff', border: 'none',
                                          borderRadius: 6, cursor: 'pointer',
                                          boxShadow: '0 1px 2px rgba(194, 65, 12, 0.2)',
                                          transition: 'all 0.15s ease'
                                        }}
                                        onClick={() => navigateToTarget(target)}
                                      >
                                        <span>Sửa ngay</span>
                                        <ArrowRight size={13} />
                                      </button>
                                    )}
                                  </div>
                                )
                              })}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div style={{
          padding: '14px 22px', borderTop: '1px solid var(--border)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          background: 'var(--surface-1)'
        }}>
          <div className="text-dim" style={{ fontSize: 12 }}>
            {!data?.canSubmit && (
              <span>Hoàn thành ít nhất 1 phần đạt chuẩn để kích hoạt gửi duyệt.</span>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: '9px 20px', fontSize: 14, fontWeight: 500,
                background: 'var(--surface-2)', color: 'var(--text)', border: '1px solid var(--border)',
                borderRadius: 8, cursor: 'pointer',
                transition: 'all 0.15s ease'
              }}
            >
              Đóng
            </button>
            <button
              type="button"
              disabled={!data?.canSubmit || submitCourse.isPending}
              onClick={handleConfirmSubmit}
              style={{
                display: 'flex', alignItems: 'center', gap: 6,
                padding: '9px 22px', fontSize: 14, fontWeight: 600,
                background: data?.canSubmit ? 'var(--accent)' : 'var(--border)',
                color: data?.canSubmit ? 'var(--surface)' : 'var(--text-muted)',
                border: 'none', borderRadius: 8,
                cursor: data?.canSubmit ? 'pointer' : 'not-allowed',
                boxShadow: data?.canSubmit ? '0 2px 4px rgba(37, 99, 235, 0.3)' : 'none',
                transition: 'all 0.15s ease'
              }}
            >
              <Send size={15} />
              <span>{submitCourse.isPending ? 'Đang gửi duyệt...' : 'Gửi duyệt ngay'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Modal Thông báo kết quả gửi duyệt */}
      {resultModal && (
        <div style={{
          position: 'fixed', inset: 0,
          background: 'rgba(0, 0, 0, 0.6)',
          zIndex: 100010,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: 16
        }}>
          <div style={{
            maxWidth: 440, width: '100%',
            background: 'var(--surface-1)',
            borderRadius: 16, padding: '28px 24px',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
            display: 'flex', flexDirection: 'column', alignItems: 'center',
            textAlign: 'center'
          }}>
            <div style={{
              width: 56, height: 56, borderRadius: '50%',
              background: resultModal.type === 'SUCCESS' ? 'var(--good-soft)' : 'var(--bad-soft)',
              border: `2px solid ${resultModal.type === 'SUCCESS' ? 'var(--good-border)' : 'var(--bad-border)'}`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              marginBottom: 14
            }}>
              {resultModal.type === 'SUCCESS' ? (
                <CheckCircle2 size={32} color='var(--good)' />
              ) : (
                <AlertTriangle size={32} color='var(--bad)' />
              )}
            </div>

            <h3 style={{
              fontSize: 18, fontWeight: 700, margin: '0 0 8px',
              color: resultModal.type === 'SUCCESS' ? 'var(--good)' : 'var(--bad)'
            }}>
              {resultModal.title}
            </h3>

            <p style={{
              fontSize: 14, color: 'var(--text-dim)', lineHeight: 1.55,
              margin: 0
            }}>
              {resultModal.message}
            </p>

            {resultModal.type === 'SUCCESS' && (
              <div style={{
                marginTop: 14, padding: '10px 14px', borderRadius: 8,
                background: 'var(--bg)', border: '1px solid var(--border)',
                fontSize: 12, color: 'var(--text-muted)', lineHeight: 1.5
              }}>
                Ban Quản trị sẽ tiến hành thẩm định và phản hồi kết quả trong thời gian sớm nhất.
              </div>
            )}

            <button
              type="button"
              style={{
                marginTop: 22, width: '100%',
                padding: '11px 0', fontSize: 14, fontWeight: 600,
                background: resultModal.type === 'SUCCESS' ? 'var(--good)' : 'var(--bad)',
                color: 'var(--surface)', border: 'none', borderRadius: 8,
                cursor: 'pointer', boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                transition: 'all 0.15s ease'
              }}
              onClick={() => {
                const wasSuccess = resultModal.type === 'SUCCESS'
                setResultModal(null)
                if (wasSuccess) {
                  onClose()
                }
              }}
            >
              {resultModal.type === 'SUCCESS' ? 'Đã hiểu' : 'Đóng & Thử lại'}
            </button>
          </div>
        </div>
      )}
      <CourseRulesModal
        isOpen={rulesOpen}
        onClose={() => setRulesOpen(false)}
      />
    </div>,
    document.body
  )
}
