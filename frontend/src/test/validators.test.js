import test from 'node:test'
import assert from 'node:assert/strict'
import {
  PART_OF_SPEECH_LABELS,
  PART_OF_SPEECH_OPTIONS,
  normalizePartOfSpeech,
  validateEnglishSentence,
  validateInteger,
  validateMediaUrl,
  validateOriginalPrice,
  validateOtp,
  validatePartOfSpeech,
  validateRegexPattern,
  validateRequiredText,
  validateTitle,
  validateVideoUrl,
  validateVocabAudio,
  validateVocabExamples,
  validateVocabWord,
} from '../features/shared/utils/validators.js'

test('validateTitle enforces required, min/max length, and at least one letter/digit', () => {
  assert.equal(validateTitle('', { label: 'Tên khóa học' }), 'Tên khóa học không được để trống')
  assert.equal(validateTitle('   ', { label: 'Tên khóa học' }), 'Tên khóa học không được để trống')
  assert.notEqual(validateTitle('AB', { label: 'Tên khóa học' }), '')
  assert.notEqual(validateTitle('  AB  ', { label: 'Tên khóa học' }), '')
  assert.equal(validateTitle('ABC', { label: 'Tên khóa học' }), '')
  assert.equal(validateTitle('123', { label: 'Tên khóa học' }), '')
  assert.equal(validateTitle('TOEIC 650+ Bứt phá!', { label: 'Tên khóa học' }), '')
  assert.notEqual(validateTitle('!!!???', { label: 'Tên khóa học' }), '')
  assert.notEqual(validateTitle('---___', { label: 'Tên khóa học' }), '')
  assert.equal(validateTitle('A'.repeat(150), { label: 'Tên khóa học' }), '')
  assert.notEqual(validateTitle('A'.repeat(151), { label: 'Tên khóa học' }), '')
  assert.equal(validateTitle('A'.repeat(100), { label: 'Tên mục', max: 100 }), '')
  assert.notEqual(validateTitle('A'.repeat(101), { label: 'Tên mục', max: 100 }), '')
  assert.equal(validateTitle(`  ${'A'.repeat(150)}  `, { label: 'Tên khóa học' }), '')
})

test('validateInteger accepts only non-negative integer strings within [min, max]', () => {
  // Optional empty
  assert.equal(validateInteger('', { label: 'Thời lượng', min: 1, max: 9999 }), '')
  assert.equal(validateInteger('   ', { label: 'Thời lượng', min: 1, max: 9999 }), '')
  // Required empty
  assert.notEqual(validateInteger('', { label: 'Thời hạn', required: true, min: 6, max: 120 }), '')

  // Invalid numeric strings
  for (const bad of ['-5', '1.5', '1e3', 'abc', '+10', '12a', '1,000']) {
    assert.notEqual(validateInteger(bad, { label: 'Giá bán', max: 9_999_999_999 }), '', `Expected "${bad}" to fail`)
  }

  // Boundaries
  assert.notEqual(validateInteger('0', { label: 'Thời lượng', min: 1, max: 9999 }), '')
  assert.equal(validateInteger('1', { label: 'Thời lượng', min: 1, max: 9999 }), '')
  assert.equal(validateInteger('9999', { label: 'Thời lượng', min: 1, max: 9999 }), '')
  assert.notEqual(validateInteger('10000', { label: 'Thời lượng', min: 1, max: 9999 }), '')

  assert.equal(validateInteger('0', { label: 'Giá bán', max: 9_999_999_999 }), '')
  assert.equal(validateInteger('9999999999', { label: 'Giá bán', max: 9_999_999_999 }), '')
  assert.notEqual(validateInteger('10000000000', { label: 'Giá bán', max: 9_999_999_999 }), '')

  assert.notEqual(validateInteger('5', { label: 'Thời hạn', required: true, min: 6, max: 120 }), '')
  assert.equal(validateInteger(6, { label: 'Thời hạn', required: true, min: 6, max: 120 }), '')
  assert.equal(validateInteger('120', { label: 'Thời hạn', required: true, min: 6, max: 120 }), '')
  assert.notEqual(validateInteger('121', { label: 'Thời hạn', required: true, min: 6, max: 120 }), '')

  assert.notEqual(validateInteger('0', { label: 'Thời gian Nghe', required: true, min: 1, max: 180 }), '')
  assert.equal(validateInteger(45, { label: 'Thời gian Nghe', required: true, min: 1, max: 180 }), '')
  assert.equal(validateInteger('180', { label: 'Thời gian Đọc', required: true, min: 1, max: 180 }), '')
  assert.notEqual(validateInteger('181', { label: 'Thời gian Đọc', required: true, min: 1, max: 180 }), '')

  assert.notEqual(validateInteger('0', { label: 'Giới hạn thời gian', min: 1, max: 300 }), '')
  assert.equal(validateInteger('1', { label: 'Giới hạn thời gian', min: 1, max: 300 }), '')
  assert.equal(validateInteger('300', { label: 'Giới hạn thời gian', min: 1, max: 300 }), '')
  assert.notEqual(validateInteger('301', { label: 'Giới hạn thời gian', min: 1, max: 300 }), '')
})

test('validateOriginalPrice compares against sale price and respects integer bounds', () => {
  assert.equal(validateOriginalPrice('', '1000000'), '')
  assert.equal(validateOriginalPrice('500000', ''), '')
  assert.equal(validateOriginalPrice('500000', '500000'), '')
  assert.equal(validateOriginalPrice('1500000', '1000000'), '')
  assert.notEqual(validateOriginalPrice('500000', '1000000'), '')
  assert.equal(validateOriginalPrice('500000', '400000'), '')
  assert.notEqual(validateOriginalPrice('-100', '0'), '')
  assert.notEqual(validateOriginalPrice('10000000000', '0'), '')
})

test('validateOtp requires exact 6 digits', () => {
  assert.notEqual(validateOtp(''), '')
  assert.notEqual(validateOtp('123'), '')
  assert.notEqual(validateOtp('12345'), '')
  assert.notEqual(validateOtp('12345a'), '')
  assert.notEqual(validateOtp('1234567'), '')
  assert.equal(validateOtp('123456'), '')
  assert.equal(validateOtp(' 012345 '), '')
})

test('validateMediaUrl accepts http(s), protocol-relative, and root-relative URLs', () => {
  assert.notEqual(validateMediaUrl(''), '')
  assert.notEqual(validateMediaUrl('ftp://example.com/a.png'), '')
  assert.notEqual(validateMediaUrl('not a url'), '')
  assert.equal(validateMediaUrl('https://example.com/a.png'), '')
  assert.equal(validateMediaUrl('http://example.com/audio.mp3'), '')
  assert.equal(validateMediaUrl('//cdn.example.com/a.png'), '')
  assert.equal(validateMediaUrl('/uploads/a.png'), '')
})

test('validateRegexPattern checks JS RegExp syntax and skips empty strings', () => {
  assert.equal(validateRegexPattern(''), '')
  assert.equal(validateRegexPattern('   '), '')
  assert.equal(validateRegexPattern('(?<!\\d)0\\d{9}(?!\\d)'), '')
  const err = validateRegexPattern('[unclosed(')
  assert.notEqual(err, '')
  assert.ok(err.startsWith('Cú pháp Regex lỗi:'))
})

test('validateVocabWord enforces VOC-01 pattern and max 40 chars', () => {
  assert.notEqual(validateVocabWord(''), '')
  assert.notEqual(validateVocabWord('   '), '')
  assert.equal(validateVocabWord('nation'), '')
  assert.equal(validateVocabWord("don't"), '')
  assert.equal(validateVocabWord('ice-cream'), '')
  assert.equal(validateVocabWord('Mr.'), '')
  assert.equal(validateVocabWord('a'.repeat(40)), '')

  assert.notEqual(validateVocabWord('abc1'), '')
  assert.notEqual(validateVocabWord('café'), '')
  assert.notEqual(validateVocabWord('tiếng việt'), '')
  assert.notEqual(validateVocabWord('hello!'), '')
  assert.notEqual(validateVocabWord('a'.repeat(41)), '')
})

test('validateVocabAudio and validateVocabExamples require at least 1 audio and 1 example', () => {
  assert.notEqual(validateVocabAudio(null, null), '')
  assert.equal(validateVocabAudio({ fileName: 'uk.mp3' }, null), '')
  assert.equal(validateVocabAudio(null, { fileName: 'us.mp3' }), '')
  assert.equal(validateVocabAudio({ fileName: 'uk.mp3' }, { fileName: 'us.mp3' }), '')

  assert.notEqual(validateVocabExamples(null), '')
  assert.notEqual(validateVocabExamples([]), '')
  assert.equal(validateVocabExamples([{ sentenceEn: '', sentenceVi: '' }]), '')
})

test('PART_OF_SPEECH_OPTIONS, normalizePartOfSpeech, and validatePartOfSpeech align with VOC-02 rules', () => {
  assert.deepEqual(PART_OF_SPEECH_OPTIONS, ['n', 'v', 'adj', 'adv', 'prep', 'conj', 'pron', 'det', 'interj', 'phr'])
  for (const pos of PART_OF_SPEECH_OPTIONS) {
    assert.ok(PART_OF_SPEECH_LABELS[pos])
    assert.equal(validatePartOfSpeech(pos), '')
  }
  for (const full of ['noun', 'verb', 'adjective', 'adverb', 'preposition', 'conjunction', 'pronoun', 'determiner', 'interjection', 'phrase']) {
    assert.equal(validatePartOfSpeech(full), '')
    assert.equal(normalizePartOfSpeech(full).length > 0, true)
  }

  assert.equal(normalizePartOfSpeech('n.'), 'n')
  assert.equal(normalizePartOfSpeech('Adj.'), 'adj')
  assert.equal(normalizePartOfSpeech('Noun'), 'n')
  assert.equal(normalizePartOfSpeech('noun/verb'), 'noun/verb')

  assert.notEqual(validatePartOfSpeech(''), '')
  assert.notEqual(validatePartOfSpeech('n.'), '')
  assert.notEqual(validatePartOfSpeech('noun/verb'), '')
})

test('validateEnglishSentence and validateRequiredText validate vocab example fields', () => {
  assert.notEqual(validateEnglishSentence(''), '')
  assert.equal(validateEnglishSentence('', { required: false }), '')
  assert.equal(validateEnglishSentence('I live in a nation.'), '')
  assert.equal(validateEnglishSentence("It's 50% off! (Yes/No): $10-20; \"great\"?"), '')
  assert.notEqual(validateEnglishSentence('Xin chào'), '')
  assert.notEqual(validateEnglishSentence('It’s fine'), '')
  assert.notEqual(validateEnglishSentence('a'.repeat(501)), '')

  assert.notEqual(validateRequiredText('', { label: 'Nghĩa tiếng Việt' }), '')
  assert.equal(validateRequiredText('quốc gia', { label: 'Nghĩa tiếng Việt' }), '')
  assert.notEqual(validateRequiredText('a'.repeat(501), { label: 'Nghĩa tiếng Việt' }), '')
})

test('validateVideoUrl supports YouTube, Drive /file/d/, and direct mp4/webm/ogg/m4v links', () => {
  assert.notEqual(validateVideoUrl(''), '')
  assert.equal(validateVideoUrl('', { required: false }), '')

  assert.equal(validateVideoUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=15'), '')
  assert.equal(validateVideoUrl('https://youtu.be/dQw4w9WgXcQ'), '')
  assert.equal(validateVideoUrl('https://youtube.com/embed/dQw4w9WgXcQ'), '')
  assert.equal(validateVideoUrl('https://youtube.com/shorts/dQw4w9WgXcQ'), '')
  assert.equal(validateVideoUrl('https://drive.google.com/file/d/1AbC_xYz-99/view?usp=sharing'), '')
  assert.equal(validateVideoUrl('https://drive.google.com/file/d/1AbC_xYz-99/preview'), '')
  assert.equal(validateVideoUrl('https://res.cloudinary.com/demo/video/upload/sea_turtle.mp4'), '')
  assert.equal(validateVideoUrl('https://cdn.example.com/video.webm?token=abc'), '')
  assert.equal(validateVideoUrl('https://cdn.example.com/video.ogg'), '')
  assert.equal(validateVideoUrl('https://cdn.example.com/video.m4v'), '')

  assert.notEqual(validateVideoUrl('ftp://example.com/video.mp4'), '')
  assert.notEqual(validateVideoUrl('https://example.com/page'), '')
  assert.notEqual(validateVideoUrl('https://drive.google.com/open?id=1AbC_xYz-99'), '')
  assert.notEqual(validateVideoUrl('https://drive.google.com/drive/folders/12345'), '')
  assert.notEqual(validateVideoUrl('https://www.youtube.com/watch?v=abc def'), '')
})
