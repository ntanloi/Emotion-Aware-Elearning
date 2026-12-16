import React, { createContext, useContext, useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '@auth/store/authStore.js'
import {
  buildLoginRedirectUrl,
  getJwtTokenVersion,
} from '@auth/utils/sessionUtils.js'
import { useToast } from '@shared/context/AppUIContext.jsx'
import { realtimeClient } from './realtimeClient.js'

export const RealtimeContext = createContext({
  status: 'DISCONNECTED',
  isLive: false,
  client: realtimeClient,
})

export function RealtimeProvider({ children }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const logout = useAuthStore((s) => s.logout)
  const navigate = useNavigate()
  const toast = useToast()
  const [status, setStatus] = useState(realtimeClient.getStatus())

  useEffect(() => {
    const unsub = realtimeClient.onStatusChange((newStatus) => {
      setStatus(newStatus)
    })
    return unsub
  }, [])

  useEffect(() => {
    if (isAuthenticated) {
      realtimeClient.connect()
    } else {
      realtimeClient.disconnect()
    }

    return () => {
      // Khi Provider unmount (vd đăng xuất)
      realtimeClient.disconnect()
    }
  }, [isAuthenticated])

  useEffect(() => {
    if (!isAuthenticated) return undefined

    const unsubscribe = realtimeClient.subscribe('session-revoked', (payload) => {
      const currentTv = getJwtTokenVersion(localStorage.getItem('accessToken'))
      const incomingTv = Number(payload?.tokenVersion)
      if (Number.isFinite(incomingTv) && currentTv !== null && incomingTv <= currentTv) {
        return
      }

      realtimeClient.disconnect()
      logout()
      toast.warning(
        payload?.message || 'Tài khoản đã được đăng nhập ở thiết bị hoặc trình duyệt khác.',
        6500
      )
      navigate(buildLoginRedirectUrl('session_replaced'), { replace: true })
    })

    return unsubscribe
  }, [isAuthenticated, logout, navigate, toast])

  const value = {
    status,
    isLive: status === 'LIVE',
    client: realtimeClient,
  }

  return (
    <RealtimeContext.Provider value={value}>
      {children}
    </RealtimeContext.Provider>
  )
}

export function useRealtimeStatus() {
  const ctx = useContext(RealtimeContext)
  return {
    status: ctx?.status || 'DISCONNECTED',
    isLive: !!ctx?.isLive,
  }
}
