import React, { useEffect } from 'react'
import {
  BookOpen,
  ChevronRight,
  PlayCircle,
  HelpCircle,
  CheckCircle2,
  RefreshCw,
  FileText,
  User,
  GraduationCap,
  Clock,
  DollarSign,
  Layers,
  Sparkles,
  Volume2,
} from 'lucide-react'
import RichTextViewer from '@shared/components/RichTextViewer.jsx'
import { stripHtml } from '@admin/utils/adminFormatters.js'
import { normalizePreviewOption, resolveQuestionSubFocus } from '@admin/utils/adminIssueNavigation.js'

const HAS_HTML_TAG_RE = /<[a-z][\s\S]*>/i
const HAS_RICH_MEDIA_RE = /<(img|audio|video|iframe|table|hr)\b/i

function hasVisibleRichContent(content) {
  if (!content) return false
  return Boolean(stripHtml(content)) || HAS_RICH_MEDIA_RE.test(content)
}

function renderFormattedContent(content) {
  if (HAS_HTML_TAG_RE.test(content)) {
    return <RichTextViewer html={content} />
  }
  return <div style={{ whiteSpace: 'pre-wrap' }}>{content}</div>
}

export default function ContentViewer({
  course,
  selectedItem,
  itemDetail,
  itemLoading,
  focusAnchor,
}) {
  useEffect(() => {
    if (!focusAnchor) return
    if (selectedItem !== null && (itemLoading || !itemDetail)) return

    let elementId = null
    if (selectedItem === null && focusAnchor.type === 'COURSE') {
      elementId = focusAnchor.id || 'course-overview-banner'
    } else if (focusAnchor.type === 'QUESTION' && focusAnchor.id) {
      elementId = `question-${focusAnchor.id}`
    } else if (focusAnchor.type === 'PASSAGE' && focusAnchor.id) {
      elementId = `passage-${focusAnchor.id}`
    } else if (focusAnchor.type === 'VOCAB_WORD' && focusAnchor.id) {
      elementId = `vocab-${focusAnchor.id}`
    } else if (focusAnchor.type === 'ITEM' && itemDetail?.videoUrl) {
      elementId = 'item-video-box'
    }

    const subFocus = resolveQuestionSubFocus(focusAnchor)
    const subElementId =
      focusAnchor.type === 'QUESTION' && focusAnchor.id && subFocus
        ? `question-${focusAnchor.id}-${subFocus === 'EXPLANATION' ? 'explanation' : 'options'}`
        : null

    let userScrolled = false
    const centerCol = document.querySelector('.admin-workspace-col-center')
    const stopFollow = () => {
      userScrolled = true
    }
    if (centerCol) {
      centerCol.addEventListener('wheel', stopFollow, { passive: true, once: true })
      centerCol.addEventListener('touchstart', stopFollow, { passive: true, once: true })
    }

    const scrollTarget = (behavior = 'smooth') => {
      const el = elementId ? document.getElementById(elementId) : null
      if (el) {
        const subEl = subElementId ? document.getElementById(subElementId) : null
        if (centerCol && subEl && el.offsetHeight > centerCol.clientHeight - 24) {
          subEl.scrollIntoView({ behavior, block: 'center' })
        } else {
          el.scrollIntoView({ behavior, block: 'start' })
        }
        return true
      }
      if (centerCol) {
        centerCol.scrollTo({ top: 0, behavior })
      }
      return false
    }

    const pendingImgs = []
    const onImgSettled = () => {
      if (!userScrolled) {
        scrollTarget('auto')
      }
    }

    const timer = setTimeout(() => {
      const found = scrollTarget('smooth')
      if (found && centerCol) {
        const imgs = Array.from(centerCol.querySelectorAll('img')).filter((img) => !img.complete)
        imgs.forEach((img) => {
          pendingImgs.push(img)
          img.addEventListener('load', onImgSettled, { once: true })
        })
      }
    }, 60)

    const detachTimer = setTimeout(() => {
      pendingImgs.forEach((img) => img.removeEventListener('load', onImgSettled))
    }, 1500)

    return () => {
      clearTimeout(timer)
      clearTimeout(detachTimer)
      pendingImgs.forEach((img) => img.removeEventListener('load', onImgSettled))
      if (centerCol) {
        centerCol.removeEventListener('wheel', stopFollow)
        centerCol.removeEventListener('touchstart', stopFollow)
      }
    }
  }, [focusAnchor, selectedItem, itemDetail, itemLoading])

  if (selectedItem === null) {
    const highlightBanner =
      focusAnchor?.type === 'COURSE' && focusAnchor?.id === 'course-overview-banner'
    const highlightDesc =
      focusAnchor?.type === 'COURSE' && focusAnchor?.id === 'course-description-box'

    return (
      <main className="admin-workspace-col-center">
        <div>
          {/* Hero Banner Thông tin khóa học */}
          <div
            id="course-overview-banner"
            className={highlightBanner ? 'is-issue-highlighted' : ''}
            style={{
              display: 'flex',
              gap: 24,
              marginBottom: 24,
              alignItems: 'flex-start',
              padding: 20,
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: 12,
              flexWrap: 'wrap',
            }}
          >
            {course.coverUrl && (
              <div
                style={{
                  width: 240,
                  height: 140,
                  borderRadius: 10,
                  overflow: 'hidden',
                  border: '1px solid #e2e8f0',
                  boxShadow: '0 2px 6px rgba(0,0,0,0.06)',
                  flexShrink: 0,
                  background: '#e2e8f0',
                }}
              >
                <img
                  src={course.coverUrl}
                  alt={course.title}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                  }}
                />
              </div>
            )}

            <div style={{ flex: 1, minWidth: 260 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    color: '#0284c7',
                    background: '#e0f2fe',
                    padding: '2px 8px',
                    borderRadius: 4,
                  }}
                >
                  {course.profile === 'FULL'
                    ? 'TOEIC Toàn diện'
                    : course.profile === 'LISTENING'
                    ? 'Chuyên Listening'
                    : course.profile === 'READING'
                    ? 'Chuyên Reading'
                    : 'Chuyên đề / Linh hoạt'}
                </span>
              </div>

              <h2 style={{ margin: '0 0 10px 0', fontSize: 20, fontWeight: 700, color: '#0f172a' }}>
                {course.title}
              </h2>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                  gap: 12,
                  marginTop: 14,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#334155' }}>
                  <User size={15} style={{ color: '#0284c7' }} />
                  <div>
                    <div style={{ fontSize: 11, color: '#64748b' }}>Giảng viên</div>
                    <strong>{course.teacherName || 'Chưa rõ'}</strong>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#334155' }}>
                  <GraduationCap size={15} style={{ color: '#16a34a' }} />
                  <div>
                    <div style={{ fontSize: 11, color: '#64748b' }}>Trình độ</div>
                    <strong>{course.level || 'Tất cả'}</strong>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#334155' }}>
                  <Clock size={15} style={{ color: '#d97706' }} />
                  <div>
                    <div style={{ fontSize: 11, color: '#64748b' }}>Thời lượng</div>
                    <strong>{course.durationHours || 0} giờ</strong>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#334155' }}>
                  <DollarSign size={15} style={{ color: '#0284c7' }} />
                  <div>
                    <div style={{ fontSize: 11, color: '#64748b' }}>Học phí</div>
                    <strong style={{ color: '#0284c7' }}>
                      {course.price ? `${Number(course.price).toLocaleString()} đ` : 'Miễn phí'}
                    </strong>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Mô tả khóa học */}
          <div style={{ marginBottom: 24 }}>
            <h4 style={{ fontSize: 14, fontWeight: 700, color: '#0f172a', marginBottom: 10 }}>
              Mô tả khóa học
            </h4>
            <div
              id="course-description-box"
              className={highlightDesc ? 'is-issue-highlighted' : ''}
              style={{
                padding: 16,
                background: '#ffffff',
                borderRadius: 10,
                border: '1px solid #e2e8f0',
                fontSize: 14,
                lineHeight: 1.6,
                color: '#334155',
              }}
            >
              {hasVisibleRichContent(course.description) ? (
                renderFormattedContent(course.description)
              ) : (
                <span style={{ color: '#94a3b8', fontStyle: 'italic' }}>Chưa có nội dung mô tả cho khóa học này.</span>
              )}
            </div>
          </div>
        </div>
      </main>
    )
  }

  if (itemLoading) {
    return (
      <main className="admin-workspace-col-center">
        <div style={{ padding: 48, textAlign: 'center', color: '#64748b' }}>
          <RefreshCw size={24} className="spin" style={{ marginBottom: 10, color: '#0284c7' }} />
          <div>Đang tải nội dung bài học...</div>
        </div>
      </main>
    )
  }

  if (!itemDetail) {
    return (
      <main className="admin-workspace-col-center">
        <div style={{ padding: 48, textAlign: 'center', color: '#94a3b8' }}>
          Chọn một bài học từ mục lục bên trái để xem nội dung chi tiết.
        </div>
      </main>
    )
  }

  return (
    <main className="admin-workspace-col-center">
      <div>
        {/* Breadcrumb phân cấp */}
        <div className="center-breadcrumb">
          <span>{itemDetail.sectionCode}</span>
          <ChevronRight size={13} style={{ opacity: 0.6 }} />
          {itemDetail.groupTitle && (
            <>
              <span>{itemDetail.groupTitle}</span>
              <ChevronRight size={13} style={{ opacity: 0.6 }} />
            </>
          )}
          <span style={{ color: '#0f172a', fontWeight: 600 }}>{itemDetail.title}</span>
        </div>

        {/* Tiêu đề bài học */}
        <div className="center-item-header">
          <div>
            <h3>{itemDetail.title}</h3>
            <div style={{ fontSize: 12.5, color: '#64748b', marginTop: 4, display: 'flex', gap: 10 }}>
              <span
                style={{
                  background: '#f1f5f9',
                  padding: '2px 7px',
                  borderRadius: 4,
                  fontWeight: 600,
                  color: '#475569',
                }}
              >
                {itemDetail.type}
              </span>
              <span>Thứ tự: #{itemDetail.orderIndex}</span>
              {itemDetail.timeLimitMinutes && <span>Thời lượng: {itemDetail.timeLimitMinutes} phút</span>}
            </div>
          </div>
        </div>

        {/* Video bài giảng */}
        {itemDetail.videoUrl && (
          <div
            id="item-video-box"
            className={focusAnchor?.type === 'ITEM' && String(focusAnchor?.id) === String(itemDetail.id) ? 'is-issue-highlighted' : ''}
            style={{ marginBottom: 24, borderRadius: 12 }}
          >
            <h4
              style={{
                fontSize: 13.5,
                fontWeight: 700,
                color: '#1e293b',
                marginBottom: 10,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <PlayCircle size={16} style={{ color: '#0284c7' }} />
              Video bài giảng
            </h4>
            <div
              style={{
                borderRadius: 10,
                overflow: 'hidden',
                border: '1px solid #e2e8f0',
                background: '#000000',
                maxHeight: 420,
                boxShadow: '0 2px 6px rgba(0,0,0,0.08)',
              }}
            >
              {itemDetail.videoUrl.includes('drive.google.com') || itemDetail.videoUrl.includes('youtube.com') ? (
                <iframe
                  src={itemDetail.videoUrl}
                  title="Video Preview"
                  style={{ width: '100%', height: 380, border: 'none' }}
                  allowFullScreen
                />
              ) : (
                <video src={itemDetail.videoUrl} controls style={{ width: '100%', maxHeight: 380 }} />
              )}
            </div>
          </div>
        )}

        {/* Nội dung lý thuyết RichText */}
        {itemDetail.bodyHtml && (
          <div style={{ marginBottom: 24 }}>
            <h4 style={{ fontSize: 13.5, fontWeight: 700, color: '#1e293b', marginBottom: 10 }}>
              Nội dung lý thuyết / Hướng dẫn
            </h4>
            <div
              style={{
                padding: 16,
                background: '#ffffff',
                borderRadius: 10,
                border: '1px solid #e2e8f0',
                fontSize: 14,
                lineHeight: 1.6,
              }}
            >
              {renderFormattedContent(itemDetail.bodyHtml)}
            </div>
          </div>
        )}

        {/* Đoạn văn đọc hiểu / Hội thoại (Passages) */}
        {itemDetail.passages?.length > 0 && (
          <div style={{ marginBottom: 24 }}>
            <h4
              style={{
                fontSize: 13.5,
                fontWeight: 700,
                color: '#1e293b',
                marginBottom: 10,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <BookOpen size={16} style={{ color: '#16a34a' }} />
              Đoạn văn & Tài liệu nghe ({itemDetail.passages.length})
            </h4>
            {itemDetail.passages.map((p, idx) => (
              <div
                key={p.id || idx}
                id={`passage-${p.id}`}
                className={focusAnchor?.type === 'PASSAGE' && String(focusAnchor?.id) === String(p.id) ? 'is-issue-highlighted' : ''}
                style={{
                  padding: 16,
                  background: '#f0fdf4',
                  border: '1px solid #bbf7d0',
                  borderRadius: 10,
                  marginBottom: 12,
                }}
              >
                {p.audioUrl && (
                  <div style={{ marginBottom: 10 }}>
                    <audio src={p.audioUrl} controls style={{ width: '100%', height: 36 }} />
                  </div>
                )}
                {p.imageUrl && (
                  <div style={{ marginBottom: 10 }}>
                    <img src={p.imageUrl} alt="Passage" style={{ maxHeight: 260, borderRadius: 8 }} />
                  </div>
                )}
                {p.passageHtml && renderFormattedContent(p.passageHtml)}
                {p.transcriptHtml && (
                  <div
                    style={{
                      marginTop: 10,
                      paddingTop: 8,
                      borderTop: '1px dashed #86efac',
                      fontSize: 12.5,
                      color: '#15803d',
                    }}
                  >
                    <strong>Transcript:</strong> {renderFormattedContent(p.transcriptHtml)}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Danh sách từ vựng (cho VOCAB_SET) */}
        {itemDetail.vocabWords?.length > 0 && (
          <div style={{ marginBottom: 24 }}>
            <h4
              style={{
                fontSize: 13.5,
                fontWeight: 700,
                color: '#1e293b',
                marginBottom: 12,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <Layers size={16} style={{ color: '#ea580c' }} />
              Danh sách từ vựng ({itemDetail.vocabWords.length})
            </h4>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {itemDetail.vocabWords.map((w, idx) => {
                const isWordHighlighted =
                  focusAnchor?.type === 'VOCAB_WORD' && String(focusAnchor?.id) === String(w.id)
                return (
                  <div
                    key={w.id || idx}
                    id={`vocab-${w.id}`}
                    className={`preview-question-card ${isWordHighlighted ? 'is-issue-highlighted' : ''}`}
                    style={{ padding: '14px 16px' }}
                  >
                    <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                      {w.imageUrl && (
                        <img
                          src={w.imageUrl}
                          alt={w.word}
                          style={{
                            width: 68,
                            height: 68,
                            objectFit: 'cover',
                            borderRadius: 8,
                            border: '1px solid #e2e8f0',
                            flexShrink: 0,
                          }}
                        />
                      )}
                      <div style={{ flex: 1, minWidth: 200 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <span style={{ fontSize: 15.5, fontWeight: 700, color: '#0f172a' }}>
                            {idx + 1}. {w.word}
                          </span>
                          {w.ipa && (
                            <span style={{ fontSize: 13, color: '#64748b', fontFamily: 'monospace' }}>
                              /{w.ipa.replace(/^\/|\/$/g, '')}/
                            </span>
                          )}
                          {w.partOfSpeech && (
                            <span
                              style={{
                                fontSize: 11,
                                fontWeight: 600,
                                padding: '1px 7px',
                                borderRadius: 999,
                                background: '#ffedd5',
                                color: '#c2410c',
                              }}
                            >
                              {w.partOfSpeech}
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: 13.5, color: '#334155', marginTop: 4 }}>
                          <strong>Nghĩa:</strong> {w.meaningVi || '—'}
                        </div>

                        {(w.audioUkUrl || w.audioUsUrl) && (
                          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 8 }}>
                            {w.audioUkUrl && (
                              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#475569' }}>
                                <Volume2 size={13} /> UK
                                <audio src={w.audioUkUrl} controls style={{ height: 28, width: 170 }} />
                              </label>
                            )}
                            {w.audioUsUrl && (
                              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#475569' }}>
                                <Volume2 size={13} /> US
                                <audio src={w.audioUsUrl} controls style={{ height: 28, width: 170 }} />
                              </label>
                            )}
                          </div>
                        )}

                        {w.examples?.length > 0 && (
                          <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px dashed #e2e8f0', fontSize: 12.5 }}>
                            {w.examples.map((ex, eIdx) => (
                              <div key={ex.id || eIdx} style={{ marginBottom: 4 }}>
                                <div style={{ color: '#1e293b' }}>• {ex.sentenceEn}</div>
                                {ex.sentenceVi && (
                                  <div style={{ color: '#64748b', paddingLeft: 10 }}>{ex.sentenceVi}</div>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Danh sách câu hỏi kèm đáp án đúng và giải thích */}
        {itemDetail.questions?.length > 0 ? (
          <div>
            <h4
              style={{
                fontSize: 13.5,
                fontWeight: 700,
                color: '#1e293b',
                marginBottom: 12,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <HelpCircle size={16} style={{ color: '#0284c7' }} />
              Danh sách câu hỏi & Đáp án đúng ({itemDetail.questions.length})
            </h4>

            {itemDetail.questions.map((q, idx) => {
              const isQuestionHighlighted =
                focusAnchor?.type === 'QUESTION' && String(focusAnchor?.id) === String(q.id)
              const subFocus = isQuestionHighlighted ? resolveQuestionSubFocus(focusAnchor) : null
              const hasSubAnswerDetails =
                q.matchingPairs?.length > 0 ||
                q.wordChoicePairs?.length > 0 ||
                q.sentenceFillBlanks?.length > 0 ||
                q.dragDropOptions?.length > 0

              return (
                <div
                  key={q.id || idx}
                  className={`preview-question-card ${isQuestionHighlighted ? 'is-issue-highlighted' : ''}`}
                  id={`question-${q.id}`}
                >
                  <div className="preview-question-number">
                    <span>Câu {idx + 1}</span>
                    {q.tag && (
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 500,
                          color: '#64748b',
                          background: '#f1f5f9',
                          padding: '1px 6px',
                          borderRadius: 4,
                        }}
                      >
                        {q.tag}
                      </span>
                    )}
                  </div>

                  {q.imageUrl && (
                    <div style={{ marginBottom: 10 }}>
                      <img src={q.imageUrl} alt="Question" style={{ maxHeight: 220, borderRadius: 8 }} />
                    </div>
                  )}

                  {q.audioUrl && (
                    <div style={{ marginBottom: 10 }}>
                      <audio src={q.audioUrl} controls style={{ width: '100%', height: 34 }} />
                    </div>
                  )}

                  <div className="preview-question-prompt">{q.promptText}</div>

                  {/* Các lựa chọn trắc nghiệm */}
                  {q.options?.length > 0 && (
                    <div
                      id={`question-${q.id}-options`}
                      className={`preview-options-list ${subFocus === 'OPTIONS' ? 'is-sub-highlighted' : ''}`}
                    >
                      {q.options.map((opt) => {
                        const { label: optLabel, content: optText } = normalizePreviewOption(opt)
                        return (
                          <div
                            key={opt.id}
                            className={`preview-option-row ${opt.isCorrect ? 'correct' : ''}`}
                          >
                            {optLabel && (
                              <div style={{ minWidth: 26, fontWeight: 700, fontSize: 13.5 }}>{optLabel}.</div>
                            )}
                            <div style={{ flex: 1 }}>
                              {optText && optText.trim() !== '' ? (
                                optText
                              ) : (
                                <span style={{ color: '#94a3b8', fontStyle: 'italic' }}>(Xem nội dung qua audio)</span>
                              )}
                            </div>
                            {opt.isCorrect && (
                              <span
                                style={{
                                  fontSize: 11.5,
                                  fontWeight: 700,
                                  color: '#15803d',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: 4,
                                  background: '#dcfce7',
                                  padding: '2px 8px',
                                  borderRadius: 4,
                                }}
                              >
                                <CheckCircle2 size={13} /> Đáp án đúng
                              </span>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  )}

                  {/* Đáp án điền từ / nghe chép */}
                  {q.correctText && (
                    <div
                      id={q.options?.length ? undefined : `question-${q.id}-options`}
                      className={subFocus === 'OPTIONS' && !q.options?.length ? 'is-sub-highlighted' : ''}
                      style={{
                        background: 'rgba(16, 185, 129, 0.08)',
                        border: '1px solid rgba(16, 185, 129, 0.25)',
                        padding: '8px 12px',
                        borderRadius: 6,
                        fontSize: 13,
                        color: '#166534',
                        marginBottom: 8,
                      }}
                    >
                      <strong>Đáp án chuẩn:</strong> {q.correctText}
                    </div>
                  )}

                  {/* Các dạng đáp án đặc thù khác (nối cặp, chọn từ, điền câu, kéo thả) */}
                  {hasSubAnswerDetails && (
                    <div
                      id={!q.options?.length && !q.correctText ? `question-${q.id}-options` : undefined}
                      className={
                        subFocus === 'OPTIONS' && !q.options?.length && !q.correctText ? 'is-sub-highlighted' : ''
                      }
                      style={{
                        background: '#f0fdf4',
                        border: '1px solid #bbf7d0',
                        borderRadius: 8,
                        padding: '10px 12px',
                        fontSize: 12.5,
                        color: '#166534',
                        marginBottom: 8,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 4,
                      }}
                    >
                      <strong>Đáp án chuẩn:</strong>
                      {q.matchingPairs?.map((p, pIdx) => (
                        <div key={p.id || pIdx}>
                          • {p.leftContent} → <strong>{p.rightContent}</strong>
                        </div>
                      ))}
                      {q.wordChoicePairs?.map((p, pIdx) => (
                        <div key={p.id || pIdx}>
                          • Ô #{p.orderIndex ?? pIdx + 1}: {p.optionA} / {p.optionB} →{' '}
                          <strong>Đáp án {p.correctOption}</strong>
                        </div>
                      ))}
                      {q.sentenceFillBlanks?.map((b, bIdx) => (
                        <div key={b.id || bIdx}>
                          • Ô #{b.orderIndex ?? bIdx + 1}: <strong>{b.correctText}</strong>
                          {b.hint ? ` (gợi ý: ${b.hint})` : ''}
                        </div>
                      ))}
                      {q.dragDropOptions?.map((d, dIdx) => (
                        <div key={d.id || dIdx}>
                          • {d.text} {d.blankOrder ? `→ Ô #${d.blankOrder}` : ''}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Giải thích chi tiết */}
                  {q.explanation && (
                    <div
                      id={`question-${q.id}-explanation`}
                      className={`preview-explanation-box ${subFocus === 'EXPLANATION' ? 'is-sub-highlighted' : ''}`}
                    >
                      <strong>Giải thích chi tiết:</strong>
                      <div style={{ marginTop: 4, whiteSpace: 'pre-wrap' }}>{q.explanation}</div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        ) : itemDetail.type !== 'VOCAB_SET' && itemDetail.type !== 'VIDEO_LECTURE' && itemDetail.type !== 'GRAMMAR_ARTICLE' ? (
          <div
            style={{
              padding: 24,
              textAlign: 'center',
              color: '#94a3b8',
              background: '#f8fafc',
              borderRadius: 8,
            }}
          >
            Bài học này không có bộ câu hỏi trắc nghiệm.
          </div>
        ) : itemDetail.type === 'VOCAB_SET' && (!itemDetail.vocabWords || itemDetail.vocabWords.length === 0) ? (
          <div
            style={{
              padding: 24,
              textAlign: 'center',
              color: '#94a3b8',
              background: '#f8fafc',
              borderRadius: 8,
            }}
          >
            Bộ từ vựng này hiện chưa có từ nào.
          </div>
        ) : null}
      </div>
    </main>
  )
}
