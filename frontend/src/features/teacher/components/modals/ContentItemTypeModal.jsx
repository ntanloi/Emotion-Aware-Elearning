import { useEffect, useState } from 'react'
import Modal from '@shared/components/ui/Modal.jsx'
import FieldError from '@shared/components/ui/FieldError.jsx'
import { useBlurValidation } from '@shared/hooks/useBlurValidation.js'
import { validateInteger, validateTitle } from '@shared/utils/validators.js'
import { useCreateContentItem } from '@teacher/hooks/useTeacherContentItems.js'
import { ActivityTypeIcon } from '@shared/components/ui/AppIcons.jsx'
import { ArrowLeft } from 'lucide-react'

const TYPES = [
  { value: 'VIDEO_LECTURE', label: 'Video bài giảng', desc: 'Tải lên 1 video lý thuyết' },
  { value: 'GRAMMAR_ARTICLE', label: 'Bài viết ngữ pháp', desc: 'Soạn nội dung dạng văn bản' },
  { value: 'VOCAB_SET', label: 'Bộ từ vựng (Flashcard)', desc: 'Thêm từng thẻ từ vựng' },
  { value: 'PRACTICE_TEST', label: 'Bài luyện tập', desc: 'Soạn câu hỏi trắc nghiệm/điền từ...' },
  { value: 'DICTATION_SET', label: 'Bộ chính tả (tự sinh)', desc: 'Tự sinh từ thư viện từ vựng' },
]

/**
 * Danh sách loại hoạt động ẨN theo từng section — tuỳ ngữ cảnh mà bớt lựa chọn không phù hợp:
 *  - VOCAB (Từ vựng): mỗi Nhóm hoạt động đã tự động có sẵn 1 "Bộ từ vựng" ngay lúc tạo Nhóm
 *    (xem ContentGroupModal), nên modal này bỏ luôn Bộ từ vựng + Video bài giảng + Bài viết
 *    ngữ pháp — chỉ còn Bài luyện tập và Bộ chính tả.
 *  - GRAMMAR (Ngữ pháp) và PART1-PART7 (TOEIC Part 1-7): bỏ Bộ từ vựng + Bộ chính tả (không
 *    hợp ngữ cảnh) — còn lại Video bài giảng, Bài viết ngữ pháp, Bài luyện tập. KHÔNG áp cứng
 *    gì ở bước tạo Nhóm hoạt động (khác với VOCAB) — giáo viên tự chọn loại hoạt động cho từng
 *    nội dung như bình thường.
 *  - DICTATION (Luyện nghe chép chính tả): mỗi Nhóm hoạt động đã tự động có sẵn 1 "Bộ chính tả
 *    (tự sinh)" ngay lúc tạo Nhóm (xem ContentGroupModal), nên modal này bỏ hết 4 loại còn lại
 *    (Video bài giảng, Bài viết ngữ pháp, Bộ từ vựng, Bài luyện tập) — chỉ còn duy nhất Bộ
 *    chính tả (tự sinh), khớp với việc section này chỉ có đúng 1 loại hoạt động.
 */
const NON_VOCAB_TYPES = new Set(['VOCAB_SET', 'DICTATION_SET'])
const HIDDEN_TYPES_BY_SECTION = {
  VOCAB: new Set(['VIDEO_LECTURE', 'GRAMMAR_ARTICLE', 'VOCAB_SET']),
  GRAMMAR: NON_VOCAB_TYPES,
  PART1: NON_VOCAB_TYPES,
  PART2: NON_VOCAB_TYPES,
  PART3: NON_VOCAB_TYPES,
  PART4: NON_VOCAB_TYPES,
  PART5: NON_VOCAB_TYPES,
  PART6: NON_VOCAB_TYPES,
  PART7: NON_VOCAB_TYPES,
  DICTATION: new Set(['VIDEO_LECTURE', 'GRAMMAR_ARTICLE', 'VOCAB_SET', 'PRACTICE_TEST']),
}

/**
 * ContentItemTypeModal — bước 1: chọn 1 trong các loại hoạt động (danh sách tuỳ theo section);
 * bước 2: nhập tiêu đề (+ giới hạn thời gian nếu là Bài luyện tập). Tạo xong gọi onCreated(item)
 * để trang cha điều hướng THẲNG vào trang soạn nội dung tương ứng — không quay lại danh sách trước.
 */
export default function ContentItemTypeModal({ open, courseId, groupId, section, onClose, onCreated }) {
  const [type, setType] = useState(null)
  const [title, setTitle] = useState('')
  const [timeLimitMinutes, setTimeLimitMinutes] = useState('')
  const [error, setError] = useState(null)
  const createItem = useCreateContentItem(courseId, section)
  const hidden = HIDDEN_TYPES_BY_SECTION[section]
  const visibleTypes = hidden ? TYPES.filter((t) => !hidden.has(t.value)) : TYPES

  const { errors, field, validateAll, resetTouched } = useBlurValidation(
    { itemTitle: title, timeLimit: timeLimitMinutes },
    {
      itemTitle: (v) => validateTitle(v, { label: 'Tiêu đề hoạt động' }),
      timeLimit: (v) =>
        type === 'PRACTICE_TEST'
          ? validateInteger(v, { label: 'Giới hạn thời gian', min: 1, max: 300 })
          : '',
    }
  )

  useEffect(() => {
    if (!open) return
    setType(null)
    setTitle('')
    setTimeLimitMinutes('')
    setError(null)
    resetTouched()
  }, [open, resetTouched])

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (validateAll()) return
    setError(null)
    try {
      const created = await createItem.mutateAsync({
        groupId: groupId || null,
        type,
        title: title.trim(),
        timeLimitMinutes:
          type === 'PRACTICE_TEST' && timeLimitMinutes !== '' ? Number(timeLimitMinutes) : null,
      })
      onClose?.()
      onCreated?.(created)
    } catch (err) {
      setError(err.response?.data?.error || 'Có lỗi xảy ra, vui lòng thử lại')
    }
  }

  return (
    <Modal
      open={open}
      title={type ? 'Thông tin hoạt động' : 'Chọn loại hoạt động'}
      onClose={onClose}
      width={560}
    >
      {!type && (
        <div className="type-option-grid">
          {visibleTypes.map((t) => (
            <button key={t.value} type="button" className="type-option-card" onClick={() => setType(t.value)}>
              <span className="type-option-icon">
                <ActivityTypeIcon type={t.value} size={20} withBadge style={{ width: 38, height: 38, borderRadius: 9 }} />
              </span>
              <span className="type-option-label">{t.label}</span>
              <span className="type-option-desc">{t.desc}</span>
            </button>
          ))}
        </div>
      )}

      {type && (
        <form onSubmit={handleSubmit} noValidate>
          {error && <div className="form-error">{error}</div>}

          <button
            type="button"
            className="text-dim text-sm flex-row"
            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, marginBottom: 16, gap: 5, alignItems: 'center' }}
            onClick={() => {
              setType(null)
              setError(null)
              resetTouched()
            }}
          >
            <ArrowLeft size={14} />
            <span>Đổi loại hoạt động ({TYPES.find((t) => t.value === type)?.label})</span>
          </button>

          <div className="field">
            <label>Tiêu đề hoạt động *</label>
            <input
              type="text"
              {...field('itemTitle')}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={type === 'VOCAB_SET' ? 'VD: Danh từ - Bộ từ vựng cơ bản' : 'VD: Video bài giảng: Lý thuyết (phần 1)'}
              autoFocus
            />
            <FieldError name="itemTitle" error={errors.itemTitle} />
          </div>

          {type === 'PRACTICE_TEST' && (
            <div className="field">
              <label>Giới hạn thời gian (phút)</label>
              <input
                type="text"
                inputMode="numeric"
                {...field('timeLimit')}
                value={timeLimitMinutes}
                onChange={(e) => setTimeLimitMinutes(e.target.value)}
                placeholder="Để trống = không giới hạn"
              />
              <FieldError name="timeLimit" error={errors.timeLimit} />
            </div>
          )}

          <div className="modal-footer">
            <button type="button" className="btn secondary" onClick={onClose} disabled={createItem.isPending}>Huỷ</button>
            <button type="submit" className="btn" disabled={createItem.isPending}>
              {createItem.isPending ? 'Đang tạo...' : 'Tạo & bắt đầu soạn'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  )
}