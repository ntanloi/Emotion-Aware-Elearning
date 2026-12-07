import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { BookOpen, Info, Lightbulb, Search, X } from 'lucide-react'
import {
  COURSE_RULES_OVERVIEW,
  COURSE_RULES_TABS,
  COURSE_RULE_SECTIONS,
  RULE_SEVERITY_META,
  filterCourseRules,
} from '@teacher/utils/courseRulesCatalog.js'

const SEVERITY_ORDER = ['REQUIRED', 'ERROR', 'WARNING', 'INFO']

/**
 * CourseRulesModal — Bộ tài liệu quy tắc soạn khóa học chuẩn TOEIC cho giảng viên,
 * mở từ nút "Quy tắc" kế nút "Làm mới" trong cửa sổ Điều kiện gửi duyệt.
 */
export default function CourseRulesModal({ isOpen, onClose, initialTab = 'overview', initialQuery = '' }) {
  const [activeTab, setActiveTab] = useState(initialTab)
  const [searchQuery, setSearchQuery] = useState(initialQuery)
  const bodyRef = useRef(null)

  useEffect(() => {
    if (!isOpen) return
    setActiveTab(initialTab || 'overview')
    setSearchQuery(initialQuery || '')
  }, [isOpen, initialTab, initialQuery])

  useEffect(() => {
    if (!isOpen) return undefined
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose?.()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, onClose])

  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = 0
    }
  }, [activeTab, searchQuery])

  const searchResult = useMemo(() => filterCourseRules(searchQuery), [searchQuery])

  const activeSection = useMemo(() => {
    if (activeTab === 'overview') return null
    return COURSE_RULE_SECTIONS.find((s) => s.id === activeTab) || null
  }, [activeTab])

  if (!isOpen) return null

  return createPortal(
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="course-rules-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.()
      }}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.6)',
        zIndex: 100020,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        className="card"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: 880,
          width: '100%',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          padding: 0,
          overflow: 'hidden',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.28)',
          position: 'relative',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '16px 22px',
            borderBottom: '1px solid var(--border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            background: 'var(--surface-1)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 8,
                background: 'rgba(37, 99, 235, 0.1)',
                color: '#2563eb',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                marginTop: 2,
              }}
            >
              <BookOpen size={18} />
            </div>
            <div>
              <h2
                id="course-rules-modal-title"
                style={{ fontSize: 18, fontWeight: 700, margin: 0, color: 'var(--text)' }}
              >
                Quy tắc soạn khóa học
              </h2>
              <div className="text-dim" style={{ fontSize: 13.5, marginTop: 3 }}>
                Soạn đúng theo các quy tắc dưới đây để khóa học đạt chuẩn TOEIC và được duyệt nhanh hơn
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            title="Đóng"
            aria-label="Đóng"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 32,
              height: 32,
              padding: 0,
              flexShrink: 0,
              background: 'var(--bg)',
              color: 'var(--text-muted)',
              border: '1px solid var(--border)',
              borderRadius: 6,
              cursor: 'pointer',
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Search & Tabs */}
        <div
          style={{
            padding: '12px 22px 0',
            borderBottom: '1px solid var(--border)',
            background: 'var(--surface-1)',
          }}
        >
          <div style={{ position: 'relative', marginBottom: 12 }}>
            <Search
              size={15}
              style={{
                position: 'absolute',
                left: 12,
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#64748b',
                pointerEvents: 'none',
              }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm quy tắc theo mã hoặc từ khóa, ví dụ: Part 5, audio, từ vựng..."
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '9px 36px 9px 36px',
                fontSize: 13.5,
                borderRadius: 8,
                border: '1px solid var(--border)',
                background: 'var(--bg)',
                color: 'var(--text)',
                outline: 'none',
              }}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                title="Xóa từ khóa"
                aria-label="Xóa từ khóa tìm kiếm"
                style={{
                  position: 'absolute',
                  right: 8,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  width: 24,
                  height: 24,
                  borderRadius: '50%',
                  border: 'none',
                  background: '#e2e8f0',
                  color: '#334155',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <X size={13} />
              </button>
            )}
          </div>

          {!searchResult.isSearching && (
            <div
              role="tablist"
              aria-label="Nhóm quy tắc soạn khóa học"
              style={{
                display: 'flex',
                gap: 6,
                overflowX: 'auto',
                paddingBottom: 10,
                scrollbarWidth: 'thin',
              }}
            >
              {COURSE_RULES_TABS.map((tab) => {
                const isActive = activeTab === tab.id
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveTab(tab.id)}
                    style={{
                      padding: '6px 11px',
                      fontSize: 12.5,
                      fontWeight: isActive ? 700 : 500,
                      borderRadius: 999,
                      border: `1px solid ${isActive ? '#2563eb' : 'var(--border)'}`,
                      background: isActive ? '#2563eb' : 'var(--bg)',
                      color: isActive ? '#ffffff' : 'var(--text)',
                      whiteSpace: 'nowrap',
                      cursor: 'pointer',
                      flexShrink: 0,
                      transition: 'all 0.15s ease',
                    }}
                  >
                    {tab.label}
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {/* Body */}
        <div ref={bodyRef} style={{ padding: '18px 22px', overflowY: 'auto', flex: 1 }}>
          {searchResult.isSearching ? (
            <div>
              {searchResult.totalMatches > 0 ? (
                <>
                  <div
                    style={{
                      fontSize: 13.5,
                      fontWeight: 600,
                      color: '#1e293b',
                      marginBottom: 14,
                    }}
                  >
                    {searchResult.totalMatches} quy tắc phù hợp
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                    {searchResult.sections.map((section) => (
                      <div key={section.id}>
                        <div
                          style={{
                            fontSize: 13.5,
                            fontWeight: 700,
                            color: '#1e3a8a',
                            marginBottom: 8,
                          }}
                        >
                          {section.number}. {section.title}
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                          {section.rules.map((rule) => (
                            <RuleCard key={rule.code} rule={rule} />
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div
                  style={{
                    textAlign: 'center',
                    padding: '42px 20px',
                    borderRadius: 10,
                    border: '1px dashed var(--border)',
                    background: 'var(--bg)',
                  }}
                >
                  <div style={{ fontSize: 14.5, fontWeight: 600, color: 'var(--text)', marginBottom: 8 }}>
                    Không tìm thấy quy tắc nào khớp với &ldquo;{searchResult.query}&rdquo;.
                  </div>
                  <button
                    type="button"
                    className="btn secondary sm"
                    onClick={() => setSearchQuery('')}
                  >
                    Xem tất cả quy tắc
                  </button>
                </div>
              )}
            </div>
          ) : activeTab === 'overview' ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: 10,
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  fontSize: 13.5,
                  lineHeight: 1.55,
                  color: '#334155',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 10,
                }}
              >
                <Info size={18} color="#2563eb" style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{COURSE_RULES_OVERVIEW.intro}</span>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                  gap: 10,
                }}
              >
                {SEVERITY_ORDER.map((sevKey) => {
                  const meta = RULE_SEVERITY_META[sevKey]
                  return (
                    <div
                      key={sevKey}
                      title={meta.tooltip}
                      style={{
                        padding: '12px 14px',
                        borderRadius: 10,
                        background: meta.cardBg,
                        border: `1px solid ${meta.cardBorder}`,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                      }}
                    >
                      <div>
                        <span
                          title={meta.tooltip}
                          style={{
                            display: 'inline-block',
                            padding: '2px 10px',
                            fontSize: 12,
                            fontWeight: 700,
                            borderRadius: 999,
                            background: meta.badgeBg,
                            color: meta.badgeColor,
                            border: `1px solid ${meta.badgeBorder}`,
                          }}
                        >
                          {meta.label}
                        </span>
                      </div>
                      <div style={{ fontSize: 13, lineHeight: 1.5, color: '#1e293b' }}>
                        {meta.overviewDesc}
                      </div>
                      <div style={{ fontSize: 11.5, color: '#64748b' }}>
                        ({meta.tooltip})
                      </div>
                    </div>
                  )
                })}
              </div>

              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: 10,
                  background: '#ecfdf5',
                  border: '1px solid #a7f3d0',
                  fontSize: 13,
                  lineHeight: 1.55,
                  color: '#065f46',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 10,
                }}
              >
                <Lightbulb size={18} color="#059669" style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{COURSE_RULES_OVERVIEW.quickTip}</span>
              </div>

              <div className="text-dim" style={{ fontSize: 12.5 }}>
                {COURSE_RULES_OVERVIEW.formatHint}
              </div>

              <div
                style={{
                  borderTop: '1px solid var(--border)',
                  paddingTop: 12,
                }}
              >
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text)', marginBottom: 8 }}>
                  Truy cập nhanh theo nhóm quy tắc:
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {COURSE_RULE_SECTIONS.map((sec) => (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => setActiveTab(sec.id)}
                      style={{
                        padding: '6px 12px',
                        borderRadius: 8,
                        border: '1px solid var(--border)',
                        background: 'var(--surface-2)',
                        color: 'var(--text)',
                        fontSize: 12.5,
                        fontWeight: 500,
                        cursor: 'pointer',
                      }}
                    >
                      {sec.number}. {sec.title} ({sec.rules.length})
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : activeSection ? (
            <div>
              <div style={{ marginBottom: 14 }}>
                <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: 'var(--text)' }}>
                  {activeSection.number}. {activeSection.title}
                </h3>
                <p className="text-dim" style={{ margin: '4px 0 0', fontSize: 13.5 }}>
                  {activeSection.subtitle}
                </p>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {activeSection.rules.map((rule) => (
                  <RuleCard key={rule.code} rule={rule} />
                ))}
              </div>
            </div>
          ) : null}
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '12px 22px',
            borderTop: '1px solid var(--border)',
            background: 'var(--surface-1)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
          }}
        >
          <button
            type="button"
            className="btn secondary sm"
            onClick={onClose}
          >
            Đóng
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}

function RuleCard({ rule }) {
  const sev = RULE_SEVERITY_META[rule.severity] || RULE_SEVERITY_META.INFO
  return (
    <div
      style={{
        padding: '12px 14px',
        borderRadius: 10,
        border: '1px solid var(--border)',
        background: 'var(--bg)',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 6,
          fontSize: 13.5,
          fontWeight: 700,
          color: 'var(--text)',
          marginBottom: 6,
        }}
      >
        <span
          style={{
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
            fontSize: 12.5,
            padding: '2px 7px',
            borderRadius: 6,
            background: '#f1f5f9',
            color: '#0f172a',
            border: '1px solid #cbd5e1',
          }}
        >
          {rule.code}
        </span>
        <span style={{ color: '#94a3b8' }}>·</span>
        <span>{rule.title}</span>
        <span style={{ color: '#94a3b8' }}>·</span>
        <span
          title={sev.tooltip}
          style={{
            padding: '2px 9px',
            fontSize: 11.5,
            fontWeight: 700,
            borderRadius: 999,
            background: sev.badgeBg,
            color: sev.badgeColor,
            border: `1px solid ${sev.badgeBorder}`,
          }}
        >
          {sev.label}
        </span>
      </div>

      <div style={{ fontSize: 13.5, color: 'var(--text)', lineHeight: 1.5, marginBottom: 6 }}>
        {rule.description}
      </div>

      <div
        style={{
          fontSize: 13,
          color: '#334155',
          background: '#f8fafc',
          borderLeft: '3px solid #2563eb',
          padding: '6px 10px',
          borderRadius: '0 6px 6px 0',
          lineHeight: 1.45,
        }}
      >
        <strong>Cách làm:</strong> {rule.howTo}
      </div>
    </div>
  )
}
