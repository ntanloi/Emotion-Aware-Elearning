import { useCallback, useMemo, useRef, useState } from 'react'

/**
 * Hook quản lý validate kiểu "onTouched":
 * - Chưa chạm (chưa blur) vào ô: không báo lỗi.
 * - Rời khỏi ô lần đầu (onBlur): đánh dấu đã chạm và hiện lỗi nếu sai.
 * - Sau khi đã chạm: tự tính lại lỗi ngay khi values/rules thay đổi (lỗi tự mất khi sửa đúng).
 * - validateAll(): đánh dấu toàn bộ ô đã chạm, focus ô sai đầu tiên (theo id=fieldName) và trả về tên ô đó (hoặc null nếu hợp lệ).
 */
export function useBlurValidation(values, rules) {
  const [touched, setTouched] = useState({})
  const latestRef = useRef({ values, rules })
  latestRef.current = { values, rules }

  const markTouched = useCallback((name) => {
    setTouched((prev) => (prev[name] ? prev : { ...prev, [name]: true }))
  }, [])

  const errors = useMemo(() => {
    const next = {}
    if (!rules) return next
    for (const key of Object.keys(rules)) {
      if (!touched[key]) continue
      const rule = rules[key]
      if (typeof rule === 'function') {
        const msg = rule(values?.[key], values)
        if (msg) next[key] = msg
      }
    }
    return next
  }, [touched, values, rules])

  const field = useCallback(
    (name) => {
      const hasError = Boolean(errors[name])
      return {
        id: name,
        name,
        onBlur: () => markTouched(name),
        'aria-invalid': hasError ? 'true' : undefined,
        'aria-describedby': hasError ? `${name}-error` : undefined,
      }
    },
    [errors, markTouched]
  )

  const validateAll = useCallback(() => {
    const { values: currValues, rules: currRules } = latestRef.current
    if (!currRules) return null

    const keys = Object.keys(currRules)
    const allTouched = {}
    let firstInvalid = null

    for (const key of keys) {
      allTouched[key] = true
      if (!firstInvalid && typeof currRules[key] === 'function') {
        const msg = currRules[key](currValues?.[key], currValues)
        if (msg) {
          firstInvalid = key
        }
      }
    }

    setTouched(allTouched)

    if (firstInvalid && typeof document !== 'undefined') {
      const el = document.getElementById(firstInvalid)
      if (el) {
        el.focus?.()
        el.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
      }
    }

    return firstInvalid
  }, [])

  const resetTouched = useCallback((prefix) => {
    if (typeof prefix === 'string' && prefix.length > 0) {
      setTouched((prev) => {
        const next = {}
        let changed = false
        for (const key of Object.keys(prev)) {
          if (key.startsWith(prefix)) {
            changed = true
          } else {
            next[key] = prev[key]
          }
        }
        return changed ? next : prev
      })
    } else {
      setTouched((prev) => (Object.keys(prev).length === 0 ? prev : {}))
    }
  }, [])

  return { errors, field, validateAll, resetTouched }
}
