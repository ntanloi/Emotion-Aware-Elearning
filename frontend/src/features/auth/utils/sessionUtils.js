/**
 * Tiện ích xử lý phiên đăng nhập JWT phía Frontend (dùng chung cho HTTP Interceptor, SSE và LoginPage).
 */

/** Trích xuất `tv` (tokenVersion) từ accessToken JWT mà không cần thư viện ngoài. */
export function getJwtTokenVersion(token) {
  if (!token || typeof token !== 'string') return null
  const parts = token.split('.')
  if (parts.length !== 3 || !parts[1]) return null

  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4)
    let jsonStr = ''
    if (typeof atob === 'function') {
      const bin = atob(padded)
      const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0))
      jsonStr = new TextDecoder().decode(bytes)
    } else if (typeof Buffer !== 'undefined') {
      jsonStr = Buffer.from(padded, 'base64').toString('utf8')
    } else {
      return null
    }
    const payload = JSON.parse(jsonStr)
    const tv = Number(payload?.tv)
    return Number.isFinite(tv) ? tv : null
  } catch {
    return null
  }
}

/** Ánh xạ mã lỗi 401 từ Backend thành tham số `reason` trên trang /login. */
export function resolveSessionRedirectReason(errorCode) {
  if (!errorCode || typeof errorCode !== 'string') return null
  const normalized = errorCode.trim().toUpperCase()
  if (normalized === 'SESSION_REPLACED') return 'session_replaced'
  if (normalized === 'ACCOUNT_LOCKED') return 'account_locked'
  return null
}

/** Đọc an toàn mã lỗi từ fetch Response khi SSE bị từ chối 401/403. */
export async function readAuthFailureReasonFromResponse(response) {
  if (!response) return null
  try {
    const data = await response.clone().json()
    return resolveSessionRedirectReason(data?.error)
  } catch {
    return null
  }
}

/** Tạo URL chuyển hướng về trang đăng nhập kèm lý do nếu có. */
export function buildLoginRedirectUrl(reason) {
  return reason ? `/login?reason=${encodeURIComponent(reason)}` : '/login'
}

/** Xóa token và thông tin user khỏi localStorage. */
export function clearAuthStorage() {
  if (typeof localStorage === 'undefined') return
  localStorage.removeItem('accessToken')
  localStorage.removeItem('user')
}

/** Xóa phiên cục bộ và chuyển hướng về /login (tránh vòng lặp nếu đang ở /login hoặc /register). */
export function redirectToLoginWithReason(reason = null) {
  clearAuthStorage()
  if (typeof window === 'undefined') return
  const path = window.location.pathname
  if (path !== '/login' && path !== '/register') {
    window.location.href = buildLoginRedirectUrl(reason)
  }
}
