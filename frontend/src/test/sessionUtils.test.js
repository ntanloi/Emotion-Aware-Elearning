import test from 'node:test'
import assert from 'node:assert/strict'
import {
  buildLoginRedirectUrl,
  getJwtTokenVersion,
  resolveSessionRedirectReason,
} from '../features/auth/utils/sessionUtils.js'

function makeJwt(payload) {
  const encode = (obj) =>
    Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url')
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(payload)}.sig`
}

test('getJwtTokenVersion đọc đúng tv từ JWT base64url (kể cả ký tự tiếng Việt)', () => {
  const token = makeJwt({ sub: 'u-1', name: 'Nguyễn Văn A', role: 'STUDENT', tv: 4 })
  assert.equal(getJwtTokenVersion(token), 4)
})

test('getJwtTokenVersion trả về null với token không hợp lệ hoặc thiếu tv', () => {
  assert.equal(getJwtTokenVersion(null), null)
  assert.equal(getJwtTokenVersion('invalid-token'), null)
  assert.equal(getJwtTokenVersion(makeJwt({ sub: 'u-1' })), null)
})

test('resolveSessionRedirectReason ánh xạ đúng mã lỗi Backend sang query reason', () => {
  assert.equal(resolveSessionRedirectReason('SESSION_REPLACED'), 'session_replaced')
  assert.equal(resolveSessionRedirectReason('account_locked'), 'account_locked')
  assert.equal(resolveSessionRedirectReason('UNAUTHORIZED'), null)
  assert.equal(resolveSessionRedirectReason(null), null)
})

test('buildLoginRedirectUrl tạo đúng URL chuyển hướng', () => {
  assert.equal(buildLoginRedirectUrl('session_replaced'), '/login?reason=session_replaced')
  assert.equal(buildLoginRedirectUrl(null), '/login')
})
