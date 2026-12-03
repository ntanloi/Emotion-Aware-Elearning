import { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import FlashcardCard from '@shared/components/FlashcardCard.jsx'
import ConfirmDeleteModal from '@teacher/components/ConfirmDeleteModal.jsx'
import VocabWordModal from '@teacher/components/modals/VocabWordModal.jsx'
import VocabWordPickerModal from '@teacher/components/modals/VocabWordPickerModal.jsx'
import { useVocabSetWords, useSetVocabSetWords } from '@teacher/hooks/useTeacherVocabSet.js'
import { Pencil, Trash2, Plus, Lightbulb, AlertCircle } from 'lucide-react'

/**
 * VocabSetEditor — đúng luồng bạn mô tả: mỗi từ là 1 Flashcard hiển thị y hệt học viên sẽ
 * thấy (dùng lại nguyên FlashcardCard). Thêm từ bằng 2 cách: "Chọn từ có sẵn trong thư viện"
 * hoặc "Tạo từ mới". Xoá ở đây chỉ GỠ khỏi Bộ này (không xoá khỏi thư viện — từ có thể dùng
 * lại ở Bộ khác).
 */
export default function VocabSetEditor({ item }) {
  const [searchParams] = useSearchParams()
  const anchorType = (searchParams.get('anchorType') || '').toUpperCase()
  const anchorId = searchParams.get('anchorId')
  const focusRule = searchParams.get('focusRule')
  const focusWord = searchParams.get('focusWord')
  const focusTs = searchParams.get('focusTs')

  const { data: words, isLoading } = useVocabSetWords(item.id)
  const setWords = useSetVocabSetWords(item.id)

  const [wordModal, setWordModal] = useState({ open: false, word: null })
  const [pickerOpen, setPickerOpen] = useState(false)
  const [removingWord, setRemovingWord] = useState(null)
  const [error, setError] = useState(null)
  const [focusedWordId, setFocusedWordId] = useState(null)

  useEffect(() => {
    if (isLoading || !Array.isArray(words) || words.length === 0) return

    let target = null
    if (anchorType === 'VOCAB_WORD' && anchorId) {
      target = words.find((w) => String(w.id) === String(anchorId)) || null
    }
    if (!target && focusWord) {
      const normalized = focusWord.trim().toLowerCase()
      target = words.find((w) => (w.word || '').trim().toLowerCase() === normalized) || null
    }

    if (!target) {
      setFocusedWordId(null)
      return
    }

    setFocusedWordId(target.id)
    const timer = window.setTimeout(() => {
      const el = document.getElementById(`vocab-card-${target.id}`)
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }
    }, 80)
    return () => window.clearTimeout(timer)
  }, [isLoading, words, anchorType, anchorId, focusWord, focusTs])

  const currentIds = (words || []).map((w) => w.id)

  const openCreate = () => setWordModal({ open: true, word: null })
  const openEdit = (word) => setWordModal({ open: true, word })

  const handleWordSaved = async (savedWord) => {
    // Neu la tu MOI tao (chua co trong Bo nay) -> them vao cuoi danh sach hien tai
    if (!currentIds.includes(savedWord.id)) {
      setError(null)
      try {
        await setWords.mutateAsync([...currentIds, savedWord.id])
      } catch (err) {
        setError(err.response?.data?.error || 'Không thêm được từ vào Bộ, vui lòng thử lại')
      }
    }
    // Neu la SUA tu da co san -> khong can goi setVocabWords, chi can invalidate cache tu (da
    // tu dong lam trong useUpdateVocabWord/useVocabSetWords khi refetch)
  }

  const handlePickConfirm = async (pickedIds) => {
    if (pickedIds.length === 0) return
    setError(null)
    try {
      await setWords.mutateAsync([...currentIds, ...pickedIds])
    } catch (err) {
      setError(err.response?.data?.error || 'Không thêm được từ vào Bộ, vui lòng thử lại')
    }
  }

  const handleRemove = async () => {
    await setWords.mutateAsync(currentIds.filter((id) => id !== removingWord.id))
  }

  return (
    <div>
      <div className="flex-between mb-16" style={{ alignItems: 'center' }}>
        <div>
          <span className="badge neutral" style={{ fontSize: 13, padding: '4px 12px' }}>
            Tổng cộng: <strong>{(words || []).length}</strong> từ vựng
          </span>
        </div>
        <div className="flex-row" style={{ gap: 10 }}>
          <button type="button" className="btn secondary sm flex-row" style={{ gap: 6 }} onClick={() => setPickerOpen(true)}>
            <Plus size={14} /> Chọn từ thư viện
          </button>
          <button type="button" className="btn sm flex-row" style={{ gap: 6 }} onClick={openCreate}>
            <Plus size={14} /> Tạo từ mới
          </button>
        </div>
      </div>

      <div className="hint-box mb-16" style={{ fontSize: 13, color: 'var(--text-dim)', background: 'var(--surface-2)', padding: '10px 14px', borderRadius: 'var(--radius)', border: '1px solid var(--border)' }}>
        <Lightbulb size={13} style={{ marginRight: 4, verticalAlign: 'middle', display: 'inline' }} /> Mỗi thẻ hiển thị đúng như học viên sẽ thấy khi học. Bấm vào nút <strong>Lật thẻ</strong> để xem mặt sau (nghĩa &amp; ví dụ).
      </div>

      {error && <div className="form-error">{error}</div>}

      {isLoading && <p className="text-dim">Đang tải danh sách từ vựng...</p>}

      {!isLoading && (words || []).length === 0 && (
        <div className="empty-state" style={{ padding: '48px 20px', textAlign: 'center', background: 'var(--surface)', borderRadius: 'var(--radius-lg)', border: '1px dashed var(--border)' }}>
          <p className="text-dim" style={{ marginBottom: 16 }}>Bộ từ vựng này hiện chưa có từ nào.</p>
          <div className="flex-row" style={{ gap: 12, justifyContent: 'center' }}>
            <button type="button" className="btn secondary" onClick={() => setPickerOpen(true)}>
              <Plus size={15} /> Chọn từ có sẵn
            </button>
            <button type="button" className="btn" onClick={openCreate}>
              <Plus size={15} /> Tạo từ vựng mới
            </button>
          </div>
        </div>
      )}

      {!isLoading && (words || []).length > 0 && (
        <div className="vocab-set-grid mt-16">
          {(words || []).map((w) => {
            const isFocused = focusedWordId && String(focusedWordId) === String(w.id)
            return (
            <div
              key={w.id}
              id={`vocab-card-${w.id}`}
              className={`vocab-tile-container${isFocused ? ' teacher-issue-focus' : ''}`}
            >
              {isFocused && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '6px 12px',
                    background: '#fef2f2',
                    borderBottom: '1px solid #fecaca',
                    color: '#dc2626',
                    fontSize: 12,
                    fontWeight: 700,
                  }}
                >
                  <AlertCircle size={13} />
                  <span>
                    Từ vựng cần kiểm tra / sửa đổi{focusRule ? ` (${focusRule})` : ''}
                  </span>
                </div>
              )}
              <div className="vocab-tile-card-body">
                <FlashcardCard
                  word={w.word}
                  ipa={w.ipa}
                  partOfSpeech={w.partOfSpeech}
                  meaningVi={w.meaningVi}
                  imageUrl={w.imageUrl}
                  audioUkUrl={w.audioUkUrl}
                  audioUsUrl={w.audioUsUrl}
                  examples={w.examples}
                />
              </div>

              {/* Thanh điều khiển tách biệt ở chân thẻ — không đè lên nút lật thẻ */}
              <div className="vocab-tile-actions-footer">
                <button
                  type="button"
                  className="vocab-action-btn edit"
                  onClick={() => openEdit(w)}
                  title="Chỉnh sửa từ vựng này"
                >
                  <Pencil size={13} />
                  <span>Sửa từ</span>
                </button>
                <button
                  type="button"
                  className="vocab-action-btn delete"
                  onClick={() => setRemovingWord(w)}
                  title="Gỡ từ khỏi Bộ này"
                >
                  <Trash2 size={13} />
                  <span>Gỡ khỏi bộ</span>
                </button>
              </div>
            </div>
            )
          })}
        </div>
      )}

      {!isLoading && (words || []).length > 0 && (
        <div className="flex-row mt-20" style={{ gap: 12 }}>
          <button type="button" className="add-card-trigger compact" style={{ flex: 1 }} onClick={() => setPickerOpen(true)}>
            <span className="plus-icon"><Plus size={15} /></span> Chọn thêm từ có sẵn trong thư viện
          </button>
          <button type="button" className="add-card-trigger compact" style={{ flex: 1 }} onClick={openCreate}>
            <span className="plus-icon"><Plus size={15} /></span> Tạo thêm từ mới
          </button>
        </div>
      )}

      <VocabWordModal
        open={wordModal.open}
        word={wordModal.word}
        onClose={() => setWordModal({ open: false, word: null })}
        onSaved={handleWordSaved}
      />

      <VocabWordPickerModal
        open={pickerOpen}
        excludeIds={currentIds}
        onClose={() => setPickerOpen(false)}
        onConfirm={handlePickConfirm}
      />

      <ConfirmDeleteModal
        open={!!removingWord}
        title="Gỡ từ khỏi Bộ từ vựng"
        description={`Gỡ "${removingWord?.word}" khỏi Bộ này? Từ vẫn được giữ trong thư viện của bạn để dùng lại ở Bộ khác.`}
        onClose={() => setRemovingWord(null)}
        onConfirm={handleRemove}
      />
    </div>
  )
}
