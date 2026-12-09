import { useEffect } from 'react'
import { KEEP_ALIVE_DEFAULTS, shouldPingKeepAlive } from './keepAliveUtils.js'

const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api').replace(/\/+$/, '')
const ENABLED = import.meta.env.VITE_SERVICE_KEEPALIVE !== 'false'

function hasPlayingVideo() {
  if (typeof document === 'undefined') return false
  const videos = document.querySelectorAll('video')
  for (const v of videos) {
    if (!v.paused && !v.ended && v.readyState > 2) {
      return true
    }
  }
  return false
}

/**
 * Giữ toeic-backend và toeic-nlp luôn thức trong thời gian người dùng đang mở web và thao tác/xem bài.
 * Khi người dùng đóng tab hoặc rời máy quá 12 phút, hook ngừng ping để 15 phút sau Render tự cho cả hai ngủ.
 */
export function useServiceKeepAlive() {
  useEffect(() => {
    if (!ENABLED || typeof window === 'undefined' || typeof document === 'undefined') {
      return undefined
    }

    let lastActiveAt = Date.now()
    let lastMouseAt = 0
    let lastPingAt = 0

    const firePing = () => {
      lastPingAt = Date.now()
      fetch(`${API_BASE}/system/wakeup`, {
        method: 'GET',
        mode: 'cors',
        credentials: 'omit',
        cache: 'no-store',
      }).catch(() => {})
    }

    const tryPing = (force = false) => {
      const now = Date.now()
      if (
        shouldPingKeepAlive({
          now,
          lastActiveAt,
          lastPingAt,
          isVisible: document.visibilityState === 'visible',
          isVideoPlaying: hasPlayingVideo(),
          force,
        })
      ) {
        firePing()
      }
    }

    const markActive = () => {
      lastActiveAt = Date.now()
    }

    const onMouseMove = () => {
      const now = Date.now()
      if (now - lastMouseAt >= KEEP_ALIVE_DEFAULTS.mousemoveThrottleMs) {
        lastMouseAt = now
        lastActiveAt = now
      }
    }

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        lastActiveAt = Date.now()
        tryPing(false)
      }
    }

    // Đánh thức ngay khi vừa mở web
    tryPing(true)

    const events = ['pointerdown', 'keydown', 'touchstart', 'scroll']
    for (const evt of events) {
      window.addEventListener(evt, markActive, { passive: true })
    }
    window.addEventListener('mousemove', onMouseMove, { passive: true })
    document.addEventListener('visibilitychange', onVisibilityChange)

    const timer = window.setInterval(() => tryPing(false), KEEP_ALIVE_DEFAULTS.checkIntervalMs)

    return () => {
      window.clearInterval(timer)
      for (const evt of events) {
        window.removeEventListener(evt, markActive)
      }
      window.removeEventListener('mousemove', onMouseMove)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [])
}
