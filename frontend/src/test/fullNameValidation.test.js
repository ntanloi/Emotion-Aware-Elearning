import test from 'node:test'
import assert from 'node:assert/strict'
import {
  FULL_NAME_REGEX,
  validateFullName,
  validateFullNameOnChange,
} from '../features/auth/utils/fullNameValidation.js'

test('FULL_NAME_REGEX accepts Vietnamese accented and unaccented names with single spaces', () => {
  assert.equal(FULL_NAME_REGEX.test('Nguyễn Văn A'), true)
  assert.equal(FULL_NAME_REGEX.test('Nguyen Van A'), true)
  assert.equal(FULL_NAME_REGEX.test('Đỗ Thị Hồng Nhung'), true)
  assert.equal(FULL_NAME_REGEX.test('An'), true)
  assert.equal(FULL_NAME_REGEX.test('A'), true)
})

test('validateFullName accepts NFD decomposed Vietnamese names', () => {
  const nfdName = 'Nguye\u0302\u0303n Va\u0306n A\u0301nh'
  assert.equal(validateFullName(nfdName), '')
})

test('validateFullName rejects empty or whitespace-only values', () => {
  assert.equal(validateFullName(''), 'Họ và tên không được để trống')
  assert.equal(validateFullName('   '), 'Họ và tên không được để trống')
  assert.equal(validateFullName('\t\n'), 'Họ và tên không được để trống')
})

test('validateFullName rejects names exceeding 100 characters', () => {
  assert.notEqual(validateFullName('A'.repeat(101)), '')
  assert.equal(validateFullName('A'.repeat(100)), '')
})

test('validateFullName rejects digits and special characters', () => {
  assert.notEqual(validateFullName('Nguyễn Văn 1'), '')
  assert.notEqual(validateFullName('123456'), '')
  assert.notEqual(validateFullName('Nguyễn @ Văn'), '')
  assert.notEqual(validateFullName('Nguyễn-Văn'), '')
  assert.notEqual(validateFullName('Nguyễn_Văn'), '')
  assert.notEqual(validateFullName('Nguyễn.Văn'), '')
})

test('validateFullName rejects leading, trailing, multiple spaces, and tabs', () => {
  assert.notEqual(validateFullName(' Nguyễn Văn A'), '')
  assert.notEqual(validateFullName('Nguyễn Văn A '), '')
  assert.notEqual(validateFullName('Nguyễn  Văn A'), '')
  assert.notEqual(validateFullName('Nguyễn\tVăn A'), '')
  assert.notEqual(validateFullName('Nguyễn\u00A0Văn A'), '')
})

test('validateFullNameOnChange allows single trailing space while typing next word', () => {
  assert.equal(validateFullNameOnChange('Nguyễn ', false), '')
  assert.equal(validateFullNameOnChange('Nguyễn ', true), '')
})

test('validateFullNameOnChange flags invalid chars, leading space, double spaces, and cleared field when touched', () => {
  assert.notEqual(validateFullNameOnChange('Nguyễn1', false), '')
  assert.notEqual(validateFullNameOnChange(' Nguyễn', false), '')
  assert.notEqual(validateFullNameOnChange('Nguyễn  ', false), '')
  assert.notEqual(validateFullNameOnChange(' ', false), '')
  assert.equal(validateFullNameOnChange('', false), '')
  assert.equal(validateFullNameOnChange('', true), 'Họ và tên không được để trống')
})
