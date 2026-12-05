/**
 * Tập hợp regex và hàm validate dùng chung cho toàn bộ form (trả về '' nếu hợp lệ,
 * trả về chuỗi thông báo lỗi tiếng Việt nếu không hợp lệ).
 */

export const HAS_LETTER_OR_DIGIT_REGEX = /[\p{L}\p{N}]/u
export const INTEGER_REGEX = /^\d+$/
export const OTP_REGEX = /^\d{6}$/
export const VOCAB_WORD_REGEX = /^[a-zA-Z\s\-'.]+$/
export const EN_SENTENCE_REGEX = /^[A-Za-z0-9\s.,!?'"\-:;()$%/]+$/
export const HTTP_URL_REGEX = /^https?:\/\/\S+$/i
export const MEDIA_URL_REGEX = /^(https?:)?\/\/\S+$|^\/\S+$/i

export const YOUTUBE_URL_REGEX =
  /^https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:[^#\s]*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)[A-Za-z0-9_-]+(?:[?&#]\S*)?$/i
export const DRIVE_VIDEO_URL_REGEX =
  /^https?:\/\/drive\.google\.com\/file\/d\/[A-Za-z0-9_-]+(?:\/[^\s]*)?(?:\?\S*)?$/i
export const DIRECT_VIDEO_URL_REGEX =
  /^https?:\/\/\S+\.(?:mp4|webm|ogg|m4v)(?:[?#]\S*)?$/i

export const PART_OF_SPEECH_OPTIONS = [
  'n',
  'v',
  'adj',
  'adv',
  'prep',
  'conj',
  'pron',
  'det',
  'interj',
  'phr',
]

export const PART_OF_SPEECH_LABELS = {
  n: 'n (Danh từ)',
  v: 'v (Động từ)',
  adj: 'adj (Tính từ)',
  adv: 'adv (Trạng từ)',
  prep: 'prep (Giới từ)',
  conj: 'conj (Liên từ)',
  pron: 'pron (Đại từ)',
  det: 'det (Hạn định từ)',
  interj: 'interj (Thán từ)',
  phr: 'phr (Cụm từ)',
}

const PART_OF_SPEECH_FULL_FORMS = [
  'noun',
  'verb',
  'adjective',
  'adverb',
  'preposition',
  'conjunction',
  'pronoun',
  'determiner',
  'interjection',
  'phrase',
]

export const VALID_PART_OF_SPEECH_VALUES = [
  ...PART_OF_SPEECH_OPTIONS,
  ...PART_OF_SPEECH_FULL_FORMS,
]

const POS_ALIAS_MAP = {
  n: 'n',
  'n.': 'n',
  noun: 'n',
  v: 'v',
  'v.': 'v',
  verb: 'v',
  adj: 'adj',
  'adj.': 'adj',
  adjective: 'adj',
  adv: 'adv',
  'adv.': 'adv',
  adverb: 'adv',
  prep: 'prep',
  'prep.': 'prep',
  preposition: 'prep',
  conj: 'conj',
  'conj.': 'conj',
  conjunction: 'conj',
  pron: 'pron',
  'pron.': 'pron',
  pronoun: 'pron',
  det: 'det',
  'det.': 'det',
  determiner: 'det',
  interj: 'interj',
  'interj.': 'interj',
  interjection: 'interj',
  phr: 'phr',
  'phr.': 'phr',
  phrase: 'phr',
}

export function normalizePartOfSpeech(value) {
  const s = asTrimmedString(value)
  if (!s) return ''
  return POS_ALIAS_MAP[s.toLowerCase()] || s
}

export function validatePartOfSpeech(value) {
  const s = asTrimmedString(value).toLowerCase()
  if (!s) {
    return 'Vui lòng chọn từ loại (quy định VOC-02)'
  }
  if (!VALID_PART_OF_SPEECH_VALUES.includes(s)) {
    return 'Từ loại không hợp lệ theo quy định VOC-02 (chọn: n, v, adj, adv, prep, conj, pron, det, interj, phr)'
  }
  return ''
}

function asTrimmedString(value) {
  if (value == null) return ''
  return String(value).trim()
}

export function validateTitle(
  value,
  { label = 'Tiêu đề', min = 3, max = 150, required = true } = {}
) {
  const s = asTrimmedString(value)
  if (!s) {
    return required ? `${label} không được để trống` : ''
  }
  if (s.length < min) {
    return `${label} phải có ít nhất ${min} ký tự`
  }
  if (s.length > max) {
    return `${label} tối đa ${max} ký tự`
  }
  if (!HAS_LETTER_OR_DIGIT_REGEX.test(s)) {
    return `${label} phải chứa ít nhất một chữ cái hoặc chữ số`
  }
  return ''
}

export function validateRequiredText(value, { label = 'Nội dung', max = 500 } = {}) {
  const s = asTrimmedString(value)
  if (!s) {
    return `${label} không được để trống`
  }
  if (max != null && s.length > max) {
    return `${label} tối đa ${max} ký tự`
  }
  return ''
}

export function validateInteger(
  value,
  { label = 'Giá trị', required = false, min, max } = {}
) {
  const s = asTrimmedString(value)
  if (!s) {
    return required ? `${label} không được để trống` : ''
  }
  if (!INTEGER_REGEX.test(s)) {
    return `${label} phải là số nguyên không âm`
  }
  const num = Number(s)
  if (min != null && num < min) {
    return `${label} phải từ ${min.toLocaleString('vi-VN')} trở lên`
  }
  if (max != null && num > max) {
    return `${label} tối đa là ${max.toLocaleString('vi-VN')}`
  }
  return ''
}

export function validateOriginalPrice(value, salePrice) {
  const intErr = validateInteger(value, {
    label: 'Giá gốc',
    required: false,
    max: 9_999_999_999,
  })
  if (intErr) return intErr

  const origStr = asTrimmedString(value)
  if (!origStr) return ''

  const saleStr = asTrimmedString(salePrice)
  if (saleStr && INTEGER_REGEX.test(saleStr) && Number(origStr) < Number(saleStr)) {
    return 'Giá gốc phải lớn hơn hoặc bằng giá bán'
  }
  return ''
}

export function validateOtp(value) {
  const s = asTrimmedString(value)
  if (!s) {
    return 'Vui lòng nhập mã xác thực OTP gồm 6 chữ số'
  }
  if (!OTP_REGEX.test(s)) {
    return 'Mã OTP phải gồm đúng 6 chữ số'
  }
  return ''
}

export function validateMediaUrl(value) {
  const s = asTrimmedString(value)
  if (!s) {
    return 'Vui lòng nhập đường dẫn (URL).'
  }
  return MEDIA_URL_REGEX.test(s)
    ? ''
    : 'URL không hợp lệ. Vui lòng nhập địa chỉ bắt đầu bằng http://, https:// hoặc /.'
}

export function validateRegexPattern(value) {
  const s = asTrimmedString(value)
  if (!s) return ''
  try {
    new RegExp(s, 'ui')
    return ''
  } catch (err) {
    return `Cú pháp Regex lỗi: ${err.message}`
  }
}

export function validateVocabWord(value) {
  const s = asTrimmedString(value)
  if (!s) {
    return 'Từ vựng không được để trống'
  }
  if (s.length > 40) {
    return 'Từ vựng tối đa 40 ký tự'
  }
  if (!VOCAB_WORD_REGEX.test(s)) {
    return "Từ vựng chỉ được chứa chữ cái tiếng Anh, khoảng trắng, gạch nối (-), nháy đơn (') và dấu chấm (.)"
  }
  return ''
}

export function validateVocabAudio(audioUk, audioUs) {
  if (audioUk || audioUs) return ''
  return 'Vui lòng chọn ít nhất 1 file audio phát âm (UK hoặc US)'
}

export function validateVocabExamples(examples) {
  if (Array.isArray(examples) && examples.length > 0) return ''
  return 'Vui lòng thêm ít nhất 1 câu ví dụ'
}

export function validateEnglishSentence(value, { required = true } = {}) {
  const s = asTrimmedString(value)
  if (!s) {
    return required ? 'Câu ví dụ tiếng Anh không được để trống' : ''
  }
  if (s.length > 500) {
    return 'Câu ví dụ tiếng Anh tối đa 500 ký tự'
  }
  if (!EN_SENTENCE_REGEX.test(s)) {
    return 'Câu ví dụ tiếng Anh chỉ được chứa chữ cái tiếng Anh, số và dấu câu chuẩn'
  }
  return ''
}

export function validateVideoUrl(value, { required = true } = {}) {
  const s = asTrimmedString(value)
  if (!s) {
    return required ? 'Vui lòng nhập đường dẫn video' : ''
  }
  if (!HTTP_URL_REGEX.test(s)) {
    return 'Đường dẫn video phải bắt đầu bằng http:// hoặc https:// và không chứa khoảng trắng'
  }
  const supported =
    YOUTUBE_URL_REGEX.test(s) ||
    DRIVE_VIDEO_URL_REGEX.test(s) ||
    DIRECT_VIDEO_URL_REGEX.test(s)
  if (!supported) {
    return 'Link chưa được hỗ trợ. Vui lòng dùng link YouTube, Google Drive (dạng .../file/d/...) hoặc file .mp4/.webm/.ogg/.m4v'
  }
  return ''
}
