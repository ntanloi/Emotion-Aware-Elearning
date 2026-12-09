/**
 * Logic quyết định gửi tín hiệu keep-alive định kỳ (không phụ thuộc React/DOM để test được bằng Node).
 * Mục tiêu: chỉ giữ backend & toeic-nlp thức khi người dùng đang mở web và hoạt động;
 * sau khi đóng tab hoặc không tương tác quá 12 phút, trình duyệt ngừng ping để Render tự ngủ sau 15 phút.
 */

export const KEEP_ALIVE_DEFAULTS = Object.freeze({
  pingCooldownMs: 8 * 60 * 1000,   // Gửi tối đa ~8 phút/lần (< ngưỡng ngủ 15 phút của Render)
  activeWindowMs: 12 * 60 * 1000,  // Dừng ping nếu không có tương tác & không phát video quá 12 phút
  checkIntervalMs: 60 * 1000,      // Kiểm tra mỗi 1 phút
  mousemoveThrottleMs: 30 * 1000,  // Chống cập nhật quá dày khi rê chuột liên tục
})

export function shouldPingKeepAlive({
  now,
  lastActiveAt,
  lastPingAt,
  isVisible = true,
  isVideoPlaying = false,
  pingCooldownMs = KEEP_ALIVE_DEFAULTS.pingCooldownMs,
  activeWindowMs = KEEP_ALIVE_DEFAULTS.activeWindowMs,
  force = false,
}) {
  if (!isVisible && !isVideoPlaying) {
    return false
  }
  const hasRecentActivity = isVideoPlaying || now - lastActiveAt <= activeWindowMs
  if (!hasRecentActivity) {
    return false
  }
  if (force && lastPingAt <= 0) {
    return true
  }
  return lastPingAt <= 0 || now - lastPingAt >= pingCooldownMs
}
