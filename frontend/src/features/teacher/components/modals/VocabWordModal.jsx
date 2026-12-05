import { useEffect, useState } from 'react'
import { Trash2 } from 'lucide-react'
import Modal from '@shared/components/ui/Modal.jsx'
import FieldError from '@shared/components/ui/FieldError.jsx'
import { useBlurValidation } from '@shared/hooks/useBlurValidation.js'
import {
  PART_OF_SPEECH_LABELS,
  PART_OF_SPEECH_OPTIONS,
  normalizePartOfSpeech,
  validateEnglishSentence,
  validatePartOfSpeech,
  validateRequiredText,
  validateVocabAudio,
  validateVocabExamples,
  validateVocabWord,
} from '@shared/utils/validators.js'
import MediaUploader from '@shared/components/ui/MediaUploader.jsx'
import { uploadMedia } from '@shared/api/media.js'
import { useCreateVocabWord, useUpdateVocabWord } from '@teacher/hooks/useTeacherVocabWords.js'

/**
 * Các field media (image/audioUk/audioUs/example.audio) dùng MediaUploader ở chế độ
 * deferUpload=true: khi kéo-thả chỉ preview local (URL.createObjectURL), CHƯA gọi Cloudinary.
 * resolveMediaId() upload thật sự (nếu có file mới) đúng lúc bấm "Tạo từ vựng" / "Lưu thay đổi" -
 * nếu người dùng bấm Huỷ thì không có request nào lên Cloudinary cả, không cần dọn rác.
 */
const resolveMediaId = async (value, type) => {
  if (!value) return null
  if (value.id) return value.id // đã có mediaId sẵn (đang sửa từ vựng, giữ nguyên file cũ)
  if (value.file) {
    const asset = await uploadMedia(value.file, type)
    return asset.id
  }
  return null
}

const createEmptyForm = () => ({
  word: '', ipa: '', partOfSpeech: '', meaningVi: '',
  image: null, audioUk: null, audioUs: null,
  examples: [{ sentenceEn: '', sentenceVi: '', audio: null }], // [{ sentenceEn, sentenceVi, audio }]
})

/**
 * VocabWordModal — tạo mới hoặc sửa 1 từ vựng trong thư viện của giáo viên.
 * Bắt buộc: từ vựng, nghĩa tiếng Việt, ít nhất 1 audio phát âm (UK hoặc US) và ít nhất 1 câu ví dụ.
 */
export default function VocabWordModal({ open, word, onClose, onSaved }) {
  const [form, setForm] = useState(createEmptyForm)
  const [error, setError] = useState(null)
  const [submitting, setSubmitting] = useState(false) // bao trùm cả bước upload media LẪN bước gọi API lưu từ vựng
  const isEdit = !!word
  const createWord = useCreateVocabWord()
  const updateWord = useUpdateVocabWord()
  const saving = submitting || createWord.isPending || updateWord.isPending

  const exEntries = form.examples.flatMap((ex, i) => [
    [`ex.${i}.en`, ex.sentenceEn],
    [`ex.${i}.vi`, ex.sentenceVi],
  ])
  const values = {
    word: form.word,
    partOfSpeech: form.partOfSpeech,
    meaningVi: form.meaningVi,
    audio: form.audioUk || form.audioUs ? 'ok' : '',
    examples: form.examples.length > 0 ? 'ok' : '',
    ...Object.fromEntries(exEntries),
  }
  const rules = {
    word: validateVocabWord,
    partOfSpeech: validatePartOfSpeech,
    meaningVi: (v) => validateRequiredText(v, { label: 'Nghĩa tiếng Việt' }),
    audio: () => validateVocabAudio(form.audioUk, form.audioUs),
    examples: () => validateVocabExamples(form.examples),
    ...Object.fromEntries(
      form.examples.flatMap((_, i) => [
        [`ex.${i}.en`, (v) => validateEnglishSentence(v)],
        [`ex.${i}.vi`, (v) => validateRequiredText(v, { label: 'Câu dịch tiếng Việt' })],
      ])
    ),
  }
  const { errors, field, validateAll, resetTouched } = useBlurValidation(values, rules)

  useEffect(() => {
    if (!open) return
    resetTouched()
    if (word) {
      setForm({
        word: word.word || '',
        ipa: word.ipa || '',
        partOfSpeech: normalizePartOfSpeech(word.partOfSpeech),
        meaningVi: word.meaningVi || '',
        image: word.imageUrl ? { url: word.imageUrl, fileName: 'Ảnh hiện tại' } : null,
        audioUk: word.audioUkUrl ? { url: word.audioUkUrl, fileName: 'Audio UK hiện tại' } : null,
        audioUs: word.audioUsUrl ? { url: word.audioUsUrl, fileName: 'Audio US hiện tại' } : null,
        examples: (word.examples || []).map((ex) => ({
          sentenceEn: ex.sentenceEn, sentenceVi: ex.sentenceVi,
          audio: ex.audioUrl ? { url: ex.audioUrl, fileName: 'Audio ví dụ' } : null,
        })),
      })
    } else {
      setForm(createEmptyForm())
    }
    setError(null)
  }, [open, word, resetTouched])

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  const handleAudioChange = (key) => (asset) => {
    setForm((f) => ({ ...f, [key]: asset }))
    if (!asset) {
      field('audio').onBlur()
    }
  }

  const addExample = () => {
    resetTouched('ex.')
    setForm((f) => ({ ...f, examples: [...f.examples, { sentenceEn: '', sentenceVi: '', audio: null }] }))
  }

  const updateExample = (idx, key, value) => {
    const normalized =
      key === 'sentenceEn'
        ? value.replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
        : value
    setForm((f) => ({
      ...f,
      examples: f.examples.map((ex, i) => (i === idx ? { ...ex, [key]: normalized } : ex)),
    }))
  }

  const removeExample = (idx) => {
    resetTouched('ex.')
    setForm((f) => ({ ...f, examples: f.examples.filter((_, i) => i !== idx) }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null)
    if (validateAll()) return

    setSubmitting(true)
    try {
      // Chỉ upload thật sự lên Cloudinary tại đây - lúc người dùng đã chắc chắn bấm lưu.
      const [imageMediaId, audioUkMediaId, audioUsMediaId, exampleAudioIds] = await Promise.all([
        resolveMediaId(form.image, 'IMAGE'),
        resolveMediaId(form.audioUk, 'AUDIO'),
        resolveMediaId(form.audioUs, 'AUDIO'),
        Promise.all(form.examples.map((ex) => resolveMediaId(ex.audio, 'AUDIO'))),
      ])

      const payload = {
        word: form.word.trim(),
        ipa: form.ipa.trim() || null,
        partOfSpeech: normalizePartOfSpeech(form.partOfSpeech) || null,
        meaningVi: form.meaningVi.trim(),
        imageMediaId,
        audioUkMediaId,
        audioUsMediaId,
        examples: form.examples.map((ex, i) => ({
          sentenceEn: ex.sentenceEn.trim(),
          sentenceVi: ex.sentenceVi.trim(),
          audioMediaId: exampleAudioIds[i],
        })),
      }

      let saved
      if (isEdit) {
        saved = await updateWord.mutateAsync({ id: word.id, payload })
      } else {
        saved = await createWord.mutateAsync(payload)
      }
      onClose?.()
      onSaved?.(saved)
    } catch (err) {
      setError(err.response?.data?.error || 'Tải file lên hoặc lưu từ vựng thất bại, vui lòng thử lại')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal open={open} title={isEdit ? 'Sửa từ vựng' : 'Tạo từ vựng mới'} onClose={onClose} width={620}>
      <form onSubmit={handleSubmit} noValidate>
        {error && <div className="form-error">{error}</div>}

        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 16 }}>
          <div className="field">
            <label>Từ vựng *</label>
            <input type="text" {...field('word')} value={form.word} onChange={set('word')} placeholder="VD: nation" autoFocus />
            <FieldError name="word" error={errors.word} />
          </div>
          <div className="field">
            <label>Phiên âm</label>
            <input type="text" value={form.ipa} onChange={set('ipa')} placeholder="VD: /ˈneɪʃən/" />
          </div>
          <div className="field">
            <label htmlFor="partOfSpeech">Từ loại *</label>
            <select
              {...field('partOfSpeech')}
              value={form.partOfSpeech}
              onChange={set('partOfSpeech')}
            >
              <option value="">Chọn từ loại</option>
              {PART_OF_SPEECH_OPTIONS.map((p) => (
                <option key={p} value={p}>{PART_OF_SPEECH_LABELS[p] || p}</option>
              ))}
              {form.partOfSpeech && !PART_OF_SPEECH_OPTIONS.includes(form.partOfSpeech) && (
                <option value={form.partOfSpeech}>{form.partOfSpeech} (giá trị cũ)</option>
              )}
            </select>
            <FieldError name="partOfSpeech" error={errors.partOfSpeech} />
          </div>
        </div>

        <div className="field">
          <label>Nghĩa tiếng Việt *</label>
          <input type="text" {...field('meaningVi')} value={form.meaningVi} onChange={set('meaningVi')} placeholder="VD: quốc gia" />
          <FieldError name="meaningVi" error={errors.meaningVi} />
        </div>

        <div id="audio" tabIndex={-1} className="field vocab-focus-section">
          <label style={{ marginBottom: 8 }}>
            Âm thanh phát âm *{' '}
            <span className="text-dim" style={{ fontWeight: 400, fontSize: 12 }}>
              (bắt buộc ít nhất 1 audio UK hoặc US)
            </span>
          </label>
          <div
            className={`vocab-audio-grid${errors.audio ? ' is-invalid' : ''}`}
            style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}
          >
            <div>
              <label style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 6, display: 'block' }}>
                Audio UK
              </label>
              <MediaUploader
                type="AUDIO"
                value={form.audioUk}
                onChange={handleAudioChange('audioUk')}
                label="Chọn audio giọng Anh-Anh"
                deferUpload
                disabled={saving}
              />
            </div>
            <div>
              <label style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 6, display: 'block' }}>
                Audio US
              </label>
              <MediaUploader
                type="AUDIO"
                value={form.audioUs}
                onChange={handleAudioChange('audioUs')}
                label="Chọn audio giọng Anh-Mỹ"
                deferUpload
                disabled={saving}
              />
              <div className="hint">Nên có Audio US — dùng làm nguồn cho phần Luyện nghe chép chính tả tự sinh</div>
            </div>
          </div>
          <FieldError name="audio" error={errors.audio} />
        </div>

        <div className="field">
          <label>Ảnh minh hoạ (tuỳ chọn)</label>
          <MediaUploader type="IMAGE" value={form.image} onChange={(a) => setForm((f) => ({ ...f, image: a }))} deferUpload disabled={saving} />
        </div>

        <div id="examples" tabIndex={-1} className="field vocab-focus-section">
          <div className="flex-between" style={{ marginBottom: 8 }}>
            <label style={{ margin: 0 }}>
              Câu ví dụ *{' '}
              <span className="text-dim" style={{ fontWeight: 400, fontSize: 12 }}>
                (bắt buộc ít nhất 1 ví dụ)
              </span>
            </label>
            <button type="button" className="btn ghost sm" onClick={addExample}>+ Thêm câu ví dụ</button>
          </div>
          {form.examples.length === 0 && (
            <p className="text-dim text-sm">Chưa có câu ví dụ nào. Vui lòng thêm ít nhất 1 câu ví dụ.</p>
          )}
          <FieldError name="examples" error={errors.examples} />
          {form.examples.map((ex, idx) => (
            <div key={idx} className="card" style={{ marginBottom: 10, padding: 12 }}>
              <div className="flex-between" style={{ marginBottom: 8 }}>
                <span className="text-dim text-sm">Ví dụ {idx + 1}</span>
                {form.examples.length > 1 && (
                  <button type="button" className="icon-btn" onClick={() => removeExample(idx)} title="Xoá ví dụ này">
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
              <div style={{ marginBottom: 8 }}>
                <input
                  type="text"
                  {...field(`ex.${idx}.en`)}
                  value={ex.sentenceEn}
                  onChange={(e) => updateExample(idx, 'sentenceEn', e.target.value)}
                  placeholder="Câu tiếng Anh *"
                  className="vocab-example-input"
                />
                <FieldError name={`ex.${idx}.en`} error={errors[`ex.${idx}.en`]} />
              </div>
              <div style={{ marginBottom: 8 }}>
                <input
                  type="text"
                  {...field(`ex.${idx}.vi`)}
                  value={ex.sentenceVi}
                  onChange={(e) => updateExample(idx, 'sentenceVi', e.target.value)}
                  placeholder="Câu dịch tiếng Việt *"
                  className="vocab-example-input"
                />
                <FieldError name={`ex.${idx}.vi`} error={errors[`ex.${idx}.vi`]} />
              </div>
              <MediaUploader type="AUDIO" value={ex.audio} onChange={(a) => updateExample(idx, 'audio', a)} label="Audio đọc câu ví dụ (tuỳ chọn)" deferUpload disabled={saving} />
            </div>
          ))}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn secondary" onClick={onClose} disabled={saving}>Huỷ</button>
          <button type="submit" className="btn" disabled={saving}>
            {saving ? 'Đang lưu...' : isEdit ? 'Lưu thay đổi' : 'Tạo từ vựng'}
          </button>
        </div>
      </form>
    </Modal>
  )
}