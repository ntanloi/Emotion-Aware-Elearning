import { useEffect, useRef, useState, useCallback } from 'react'
import { sendClientEmotionBatch, sendFrameBatch, toClientPredictionItem } from '@student/api/emotions.js'
import { Camera, ShieldCheck, Eye, AlertCircle, Sparkles, GripHorizontal, CheckCircle2, HelpCircle, UserX, Minus, RotateCcw } from 'lucide-react'

// Chụp/phân tích 5 khung/giây và gửi 1 lô/giây lên backend: đủ mật độ để phân biệt chớp mắt/cau mày.
const FRAME_INTERVAL_MS = 200
const SEND_INTERVAL_MS = 1_000
const MAX_BATCH = 6          // BR-04: backend nhận tối đa 6 mẫu/lô
const BATCH_SIZE = 1

// Chế độ mặc định 'client' chạy MediaPipe WebAssembly trên trình duyệt; đặt VITE_AI_MODE=server để dùng lại API ảnh thô.
const AI_MODE = String(import.meta.env.VITE_AI_MODE || 'client').toLowerCase()
const USE_CLIENT_AI = AI_MODE !== 'server'

// Bảng thanh cảm xúc (giống emotion_demo) để test. Tắt bằng VITE_EMOTION_DEBUG=false trong .env của frontend.
const DEBUG_DEFAULT = import.meta.env.VITE_EMOTION_DEBUG !== 'false'
// Vạch ngưỡng minh họa khớp ngưỡng mặc định classifier.CONFIG
const DEBUG_BARS = [
  { key: 'focused', label: 'Tập trung', color: '#2e9d5b', mark: 0.65 },
  { key: 'interested', label: 'Hứng thú', color: '#3b82f6', mark: 0.50 },
  { key: 'confused', label: 'Bối rối', color: '#e0a100', mark: 0.20 },
  { key: 'bored', label: 'Chán', color: '#d64545', mark: 0.38 },
]

function toDebugSnapshot(pred) {
  const rs = pred?.raw_emotion_scores || {}
  return {
    focused: Number(rs.neutral ?? 0),
    interested: Number(rs.happy ?? 0),
    confused: Number(rs.fearful ?? 0),
    bored: Number(rs.sad ?? 0),
    state: pred?.learning_state || 'ENGAGED',
    confidence: Number(pred?.confidence ?? 0),
    cues: Array.isArray(pred?.cues) ? pred.cues : [],
    modelVersion: pred?.model_version || '',
    calibrating: Boolean(pred?.calibrating),
    calibProgress: Number(pred?.calibProgress ?? 1),
  }
}

export default function EmotionCameraCapture({
  sessionId,
  stage = 'watching',
  canSend = true,
  active,
  permissionGranted,
  onStartCalibration,
  onCalibrationComplete,
  onCancelCalibration,
  onSkipCamera,
  getVideoTimeSec,
  onPredictionUpdate,
  focusScore,
  onSuggestionTrigger,
  getExtra,
  onBatchResult,
  onSessionConflict,
}) {
  const isSetupLayout = stage === 'setup' || stage === 'calibrating'

  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const bufferRef = useRef([])
  const streamRef = useRef(null)
  const engineRef = useRef(null)
  const emotionSessionRef = useRef(null)
  const sessionKeyRef = useRef(null)
  const isProcessingFrameRef = useRef(false)
  const calibrationNotifiedRef = useRef(false)

  const [streamActive, setStreamActive] = useState(false)
  const [cameraError, setCameraError] = useState(null)
  const [aiStatus, setAiStatus] = useState(USE_CLIENT_AI ? 'idle' : 'ready') // idle | loading | ready | error
  const [lastPrediction, setLastPrediction] = useState(null)
  const [capturingCount, setCapturingCount] = useState(0)
  const [debugInfo, setDebugInfo] = useState(null)
  const [showDebug, setShowDebug] = useState(DEBUG_DEFAULT)
  const [framingInfo, setFramingInfo] = useState({
    hasFace: false,
    ready: false,
    issue: 'NO_FACE',
    hint: 'Đưa đầu và phần thân trên vào chính giữa khung hình định vị.',
  })
  const [calibState, setCalibState] = useState({ progress: 0, hasFace: true })

  // Tọa độ kéo thả của khung camera
  const [position, setPosition] = useState(null)
  const [isDragging, setIsDragging] = useState(false)
  const wrapperRef = useRef(null)
  const dragStartRef = useRef({ mouseX: 0, mouseY: 0, posX: 0, posY: 0 })

  const stageRef = useRef(stage)
  stageRef.current = stage

  const sessionIdRef = useRef(sessionId)
  sessionIdRef.current = sessionId

  const canSendRef = useRef(canSend)
  canSendRef.current = canSend

  const onCalibrationCompleteRef = useRef(onCalibrationComplete)
  onCalibrationCompleteRef.current = onCalibrationComplete

  const getVideoTimeSecRef = useRef(getVideoTimeSec)
  getVideoTimeSecRef.current = getVideoTimeSec

  const onPredictionUpdateRef = useRef(onPredictionUpdate)
  onPredictionUpdateRef.current = onPredictionUpdate

  const onSuggestionTriggerRef = useRef(onSuggestionTrigger)
  onSuggestionTriggerRef.current = onSuggestionTrigger

  const getExtraRef = useRef(getExtra)
  getExtraRef.current = getExtra

  const onBatchResultRef = useRef(onBatchResult)
  onBatchResultRef.current = onBatchResult

  const onSessionConflictRef = useRef(onSessionConflict)
  onSessionConflictRef.current = onSessionConflict

  // Xử lý kéo thả bằng chuột (chỉ áp dụng khi thu nhỏ ở góc màn hình)
  const handleMouseDown = (e) => {
    if (isSetupLayout || e.button !== 0) return
    e.preventDefault()

    const wrapper = wrapperRef.current
    const parent = wrapper?.offsetParent
    if (!wrapper || !parent) return

    const parentRect = parent.getBoundingClientRect()
    const wrapperRect = wrapper.getBoundingClientRect()

    const currentX = wrapperRect.left - parentRect.left
    const currentY = wrapperRect.top - parentRect.top

    dragStartRef.current = {
      mouseX: e.clientX,
      mouseY: e.clientY,
      posX: currentX,
      posY: currentY,
      parentWidth: parentRect.width,
      parentHeight: parentRect.height,
      wrapperWidth: wrapperRect.width,
      wrapperHeight: wrapperRect.height,
    }

    setIsDragging(true)

    const handleMouseMove = (moveEvent) => {
      const { mouseX, mouseY, posX, posY, parentWidth, parentHeight, wrapperWidth, wrapperHeight } =
        dragStartRef.current

      const dx = moveEvent.clientX - mouseX
      const dy = moveEvent.clientY - mouseY

      const minX = 8
      const maxX = parentWidth - wrapperWidth - 8
      const minY = 8
      const maxY = parentHeight - wrapperHeight - 8

      const newX = Math.max(minX, Math.min(maxX, posX + dx))
      const newY = Math.max(minY, Math.min(maxY, posY + dy))

      setPosition({ x: newX, y: newY })
    }

    const handleMouseUp = () => {
      setIsDragging(false)
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('mouseup', handleMouseUp)
    }

    window.addEventListener('mousemove', handleMouseMove)
    window.addEventListener('mouseup', handleMouseUp)
  }

  // Xử lý kéo thả trên màn hình cảm ứng
  const handleTouchStart = (e) => {
    if (isSetupLayout || e.touches.length !== 1) return
    const touch = e.touches[0]
    const wrapper = wrapperRef.current
    const parent = wrapper?.offsetParent
    if (!wrapper || !parent) return

    const parentRect = parent.getBoundingClientRect()
    const wrapperRect = wrapper.getBoundingClientRect()

    const currentX = wrapperRect.left - parentRect.left
    const currentY = wrapperRect.top - parentRect.top

    dragStartRef.current = {
      mouseX: touch.clientX,
      mouseY: touch.clientY,
      posX: currentX,
      posY: currentY,
      parentWidth: parentRect.width,
      parentHeight: parentRect.height,
      wrapperWidth: wrapperRect.width,
      wrapperHeight: wrapperRect.height,
    }

    setIsDragging(true)

    const handleTouchMove = (moveEvent) => {
      if (moveEvent.touches.length !== 1) return
      const t = moveEvent.touches[0]
      const { mouseX, mouseY, posX, posY, parentWidth, parentHeight, wrapperWidth, wrapperHeight } =
        dragStartRef.current

      const dx = t.clientX - mouseX
      const dy = t.clientY - mouseY

      const minX = 8
      const maxX = parentWidth - wrapperWidth - 8
      const minY = 8
      const maxY = parentHeight - wrapperHeight - 8

      const newX = Math.max(minX, Math.min(maxX, posX + dx))
      const newY = Math.max(minY, Math.min(maxY, posY + dy))

      setPosition({ x: newX, y: newY })
    }

    const handleTouchEnd = () => {
      setIsDragging(false)
      window.removeEventListener('touchmove', handleTouchMove)
      window.removeEventListener('touchend', handleTouchEnd)
    }

    window.addEventListener('touchmove', handleTouchMove)
    window.addEventListener('touchend', handleTouchEnd)
  }

  // Bật camera khi được cấp quyền
  const startCamera = useCallback(async () => {
    setCameraError(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, frameRate: 15 },
      })
      streamRef.current = stream
      setStreamActive(true)
    } catch (err) {
      console.warn('Học viên từ chối hoặc không tìm thấy camera:', err)
      setStreamActive(false)
      if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
        setCameraError('Trình duyệt đang chặn quyền camera. Vui lòng cấp quyền trên thanh địa chỉ hoặc bấm thử lại.')
      } else if (err?.name === 'NotFoundError' || err?.name === 'DevicesNotFoundError') {
        setCameraError('Không tìm thấy webcam trên thiết bị của bạn.')
      } else {
        setCameraError('Không thể mở camera. Bạn có thể bấm thử lại hoặc xem bài giảng không dùng camera.')
      }
    }
  }, [])

  // Tắt camera
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    setStreamActive(false)
  }, [])

  // Lắng nghe thay đổi quyền camera từ prop permissionGranted
  useEffect(() => {
    if (permissionGranted === true) {
      startCamera()
    } else {
      stopCamera()
    }
    return () => {
      stopCamera()
    }
  }, [permissionGranted, startCamera, stopCamera])

  // Gán stream vào phần tử <video> khi stream và videoRef sẵn sàng
  useEffect(() => {
    if (streamActive && streamRef.current && videoRef.current) {
      videoRef.current.srcObject = streamRef.current
      videoRef.current.play().catch((err) => console.warn('Camera play warning:', err))
    }
  }, [streamActive])

  const isSendingRef = useRef(false)

  // Chụp 1 khung hình trong bộ nhớ canvas (480x360, jpeg 0.7 ~25KB): đủ nét để MediaPipe đọc mắt/miệng/mày
  const captureFrame = useCallback(() => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) return null
    const targetW = 480
    const targetH = 360
    canvas.width = targetW
    canvas.height = targetH
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.drawImage(video, 0, 0, targetW, targetH)
    return canvas.toDataURL('image/jpeg', 0.6)
  }, [])

  const handleBatchResponse = useCallback((res) => {
    onBatchResultRef.current?.(res)
    const logs = Array.isArray(res) ? res : res?.logs
    if (res?.debug) {
      setDebugInfo((prev) => ({
        ...res.debug,
        calibrating: prev?.calibrating ?? false,
        calibProgress: prev?.calibProgress ?? 1,
      }))
    }
    if (logs && logs.length > 0) {
      const latest = logs[logs.length - 1]
      setLastPrediction(latest)
      onPredictionUpdateRef.current?.(latest)
    }
    if (res?.suggestion && onSuggestionTriggerRef.current) {
      console.log('[AI Emotion] Nhận gợi ý thích ứng:', res.suggestion)
      onSuggestionTriggerRef.current(res.suggestion)
    }
  }, [])

  const handleRecalibrate = useCallback(() => {
    emotionSessionRef.current?.recalibrate?.()
    bufferRef.current = []
    setDebugInfo((prev) => (prev ? { ...prev, calibrating: true, calibProgress: 0 } : prev))
  }, [])

  const updateFramingState = useCallback((nextFraming) => {
    if (!nextFraming) return
    setFramingInfo((prev) =>
      prev.issue === nextFraming.issue &&
      prev.hasFace === nextFraming.hasFace &&
      prev.ready === nextFraming.ready
        ? prev
        : nextFraming
    )
  }, [])

  // Reset trạng thái hiệu chỉnh mỗi khi chuyển sang pha đếm ngược 5s
  useEffect(() => {
    if (stage === 'calibrating') {
      calibrationNotifiedRef.current = false
      bufferRef.current = []
      emotionSessionRef.current?.recalibrate?.()
      setCalibState({ progress: 0, hasFace: true })
    }
  }, [stage])

  // Vòng lặp 1 (Capture & AI WASM cục bộ 200ms): chạy xuyên suốt ở setup, calibrating (5s) và watching
  const captureEnabled = Boolean(permissionGranted && streamActive && (isSetupLayout || active))
  useEffect(() => {
    if (!captureEnabled) {
      bufferRef.current = []
      setCapturingCount(0)
      isProcessingFrameRef.current = false
      return
    }

    let cancelled = false
    let serverCalibStartMs = null

    const ensureClientEngine = async () => {
      if (!USE_CLIENT_AI) return true
      try {
        if (!engineRef.current || !engineRef.current.isMediaPipeReady()) {
          setAiStatus('loading')
          const mod = await import('../emotion/mediapipeEngine.js')
          await mod.initMediaPipeDetectors()
          if (cancelled) return false
          engineRef.current = mod
        }
        const curSessionId = sessionIdRef.current
        if (!emotionSessionRef.current) {
          emotionSessionRef.current = engineRef.current.createEmotionSession()
          sessionKeyRef.current = curSessionId || null
        } else if (curSessionId && sessionKeyRef.current && sessionKeyRef.current !== curSessionId) {
          // Chỉ tạo lại phiên mới khi đổi sang session khác thực sự, KHÔNG xóa baseline khi null -> id lần đầu
          emotionSessionRef.current = engineRef.current.createEmotionSession()
          sessionKeyRef.current = curSessionId
        } else if (curSessionId && !sessionKeyRef.current) {
          sessionKeyRef.current = curSessionId
        }
        setAiStatus('ready')
        return true
      } catch (err) {
        console.error('[AI Emotion] Không nạp được MediaPipe WASM trên trình duyệt:', err)
        if (!cancelled) setAiStatus('error')
        return false
      }
    }

    if (USE_CLIENT_AI) {
      ensureClientEngine()
    }

    const captureTimer = setInterval(() => {
      if (cancelled) return
      const curStage = stageRef.current

      if (USE_CLIENT_AI) {
        const eng = engineRef.current
        const sess = emotionSessionRef.current
        const video = videoRef.current
        if (!eng || !sess || !video || !eng.isMediaPipeReady() || isProcessingFrameRef.current) return

        isProcessingFrameRef.current = true
        try {
          if (curStage === 'setup') {
            const res = eng.analyzeVideoFrame(video, sess, performance.now(), { previewOnly: true })
            if (res?.framing) updateFramingState(res.framing)
          } else if (curStage === 'calibrating') {
            const pred = eng.analyzeVideoFrame(video, sess)
            if (pred) {
              if (pred.framing) updateFramingState(pred.framing)
              const hasFace = Boolean(pred.framing?.hasFace)
              const progress = Number(pred.calibProgress ?? (pred.calibrating ? 0 : 1))
              setCalibState((prev) =>
                Math.round(prev.progress * 100) === Math.round(progress * 100) && prev.hasFace === hasFace
                  ? prev
                  : { progress, hasFace }
              )
              if (!pred.calibrating) {
                setDebugInfo(toDebugSnapshot(pred))
                if (!calibrationNotifiedRef.current) {
                  calibrationNotifiedRef.current = true
                  onCalibrationCompleteRef.current?.()
                }
              }
            }
          } else {
            const pred = eng.analyzeVideoFrame(video, sess)
            if (pred) {
              const vTime = getVideoTimeSecRef.current ? getVideoTimeSecRef.current() : null
              setDebugInfo(toDebugSnapshot(pred))
              bufferRef.current.push(toClientPredictionItem(pred, vTime))
              if (bufferRef.current.length > MAX_BATCH) bufferRef.current.shift()
            }
          }
        } catch (err) {
          console.warn('[AI Emotion] Lỗi phân tích khung hình WASM:', err)
        } finally {
          isProcessingFrameRef.current = false
        }
        return
      }

      // Chế độ server fallback (VITE_AI_MODE=server)
      if (curStage === 'calibrating') {
        if (serverCalibStartMs === null) serverCalibStartMs = performance.now()
        const elapsed = (performance.now() - serverCalibStartMs) / 5000
        const progress = Math.min(1, elapsed)
        setCalibState({ progress, hasFace: true })
        if (elapsed >= 1 && !calibrationNotifiedRef.current) {
          calibrationNotifiedRef.current = true
          onCalibrationCompleteRef.current?.()
        }
        return
      }
      serverCalibStartMs = null
      if (curStage !== 'watching') return

      const frame = captureFrame()
      if (!frame) return
      bufferRef.current.push(frame)
      if (bufferRef.current.length > MAX_BATCH) bufferRef.current.shift()
    }, FRAME_INTERVAL_MS)

    return () => {
      cancelled = true
      clearInterval(captureTimer)
      isProcessingFrameRef.current = false
    }
  }, [captureEnabled, captureFrame, updateFramingState])

  // Vòng lặp 2 (Gửi lô kết quả JSON lên Backend mỗi 1s): CHỈ chạy khi đã hiệu chỉnh xong & đang xem video
  const sendEnabled = Boolean(permissionGranted && streamActive && active && canSend && stage === 'watching' && sessionId)
  useEffect(() => {
    if (!sendEnabled) {
      bufferRef.current = []
      setCapturingCount(0)
      isSendingRef.current = false
      return
    }

    let cancelled = false
    const sendTimer = setInterval(async () => {
      if (cancelled || !canSendRef.current || isSendingRef.current || bufferRef.current.length === 0) return

      const batch = bufferRef.current.splice(0, MAX_BATCH)
      const videoTime = getVideoTimeSecRef.current ? getVideoTimeSecRef.current() : null
      const extra = getExtraRef.current ? getExtraRef.current() : {}

      isSendingRef.current = true
      try {
        const res = USE_CLIENT_AI
          ? await sendClientEmotionBatch(sessionId, batch, videoTime, extra)
          : await sendFrameBatch(sessionId, batch, videoTime, extra)
        handleBatchResponse(res)
      } catch (err) {
        const label = USE_CLIENT_AI ? 'kết quả AI client' : 'khung hình'
        console.error(`[AI Emotion] Lỗi gửi ${label} lên backend:`, err?.response?.data || err?.message || err)
        if (err?.response?.status >= 400 && err?.response?.status < 500) {
          onSessionConflictRef.current?.(err?.response?.data?.message || 'Phiên học không hợp lệ hoặc đã mở ở tab khác')
        }
      } finally {
        isSendingRef.current = false
      }
    }, SEND_INTERVAL_MS)

    return () => {
      cancelled = true
      clearInterval(sendTimer)
      bufferRef.current = []
      setCapturingCount(0)
      isSendingRef.current = false
    }
  }, [sendEnabled, sessionId, handleBatchResponse])

  // Nhãn trạng thái hiển thị
  const renderLearningStateBadge = () => {
    if (!active) {
      return (
        <div className="learning-state-pill" style={{ borderColor: '#64748b' }}>
          <span className="state-pulse-dot" style={{ background: '#94a3b8' }} />
          <span>Video tạm dừng — AI tạm nghỉ</span>
        </div>
      )
    }
    if (USE_CLIENT_AI && aiStatus === 'error') {
      return (
        <div className="learning-state-pill" style={{ borderColor: '#dc2626' }}>
          <span className="state-pulse-dot" style={{ background: '#dc2626' }} />
          <span>Không tải được AI WASM</span>
        </div>
      )
    }
    if (!lastPrediction) {
      return (
        <div className="learning-state-pill" style={{ borderColor: '#64748b' }}>
          <span className="state-pulse-dot" style={{ background: '#64748b' }} />
          <span>{USE_CLIENT_AI && aiStatus === 'loading' ? 'Đang tải mô hình AI...' : 'Đang kết nối AI...'}</span>
        </div>
      )
    }
    const state = lastPrediction.learningState || 'ENGAGED'

    const stateMap = {
      ENGAGED: { label: 'Tập trung', Icon: CheckCircle2, color: 'var(--emotion-engaged, #059669)' },
      INTERESTED: { label: 'Hứng thú', Icon: Sparkles, color: 'var(--color-primary, #2563eb)' },
      CONFUSED: { label: 'Bối rối', Icon: HelpCircle, color: 'var(--emotion-confused, #d97706)' },
      BORED: { label: 'Mất tập trung', Icon: AlertCircle, color: 'var(--emotion-bored, #dc2626)' },
      NEUTRAL: { label: 'Điềm tĩnh', Icon: Minus, color: 'var(--emotion-neutral, #64748b)' },
      NO_FACE: { label: 'Rời camera', Icon: UserX, color: 'var(--emotion-noface, #ea580c)' },
    }

    const current = stateMap[state] || stateMap.ENGAGED
    const CurrentIcon = current.Icon

    return (
      <div className="learning-state-pill" style={{ borderColor: current.color }}>
        <span className="state-pulse-dot" style={{ background: current.color }} />
        <CurrentIcon size={12} style={{ color: current.color, flexShrink: 0 }} />
        <span>{current.label}</span>
      </div>
    )
  }

  // Bảng thanh cảm xúc: điểm 0-100% của 4 trạng thái + dấu hiệu đang kích hoạt (giống cửa sổ emotion_demo)
  const renderDebugPanel = () => {
    if (!DEBUG_DEFAULT || !permissionGranted || !streamActive) return null
    const stateColor = { ENGAGED: '#2e9d5b', INTERESTED: '#3b82f6', CONFUSED: '#e0a100', BORED: '#d64545', NO_FACE: '#94a3b8' }
    return (
      <div style={{ position: 'absolute', top: 14, left: 14, zIndex: 11, pointerEvents: 'none', fontFamily: 'system-ui, sans-serif' }}>
        <button
          type="button"
          onClick={() => setShowDebug((v) => !v)}
          style={{ pointerEvents: 'auto', cursor: 'pointer', background: 'rgba(15,23,42,0.85)', color: '#e2e8f0',
            border: '1px solid rgba(255,255,255,0.25)', borderRadius: 6, fontSize: 11, padding: '3px 8px', marginBottom: 6 }}
        >
          {showDebug ? '▾ Thanh cảm xúc' : '▸ Thanh cảm xúc'}
        </button>
        {showDebug && (
          <div style={{ width: 230, padding: '8px 10px', background: 'rgba(15,23,42,0.82)', borderRadius: 8,
            border: '1px solid rgba(255,255,255,0.15)', color: '#f1f5f9', fontSize: 11.5 }}>
            {!debugInfo ? (
              <div style={{ opacity: 0.8 }}>
                {!active
                  ? 'Video tạm dừng'
                  : USE_CLIENT_AI && aiStatus === 'loading'
                    ? 'Đang tải mô hình MediaPipe WASM lần đầu (~11MB)...'
                    : USE_CLIENT_AI && aiStatus === 'error'
                      ? 'Không tải được MediaPipe WASM. Kiểm tra mạng/CDN và tải lại trang.'
                      : 'Đang hiệu chỉnh / chờ AI... (ngồi nhìn màn hình tự nhiên ~5 giây đầu)'}
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                  <div style={{ fontWeight: 700, fontSize: 13, color: stateColor[debugInfo.state] || '#fff' }}>
                    {debugInfo.state}
                    <span style={{ fontWeight: 400, opacity: 0.75, marginLeft: 6 }}>
                      tin cậy {Math.round((debugInfo.confidence ?? 0) * 100)}%
                    </span>
                  </div>
                  {USE_CLIENT_AI && (
                    <button
                      type="button"
                      onClick={handleRecalibrate}
                      title="Hiệu chỉnh lại nền khuôn mặt (5s)"
                      style={{
                        pointerEvents: 'auto',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 3,
                        background: 'rgba(255,255,255,0.1)',
                        color: '#e2e8f0',
                        border: '1px solid rgba(255,255,255,0.2)',
                        borderRadius: 4,
                        fontSize: 10,
                        padding: '2px 5px',
                      }}
                    >
                      <RotateCcw size={10} />
                      <span>Hiệu chỉnh</span>
                    </button>
                  )}
                </div>
                {USE_CLIENT_AI && debugInfo.calibrating && (
                  <div style={{ marginBottom: 6, fontSize: 10.5, color: '#93c5fd' }}>
                    Đang hiệu chỉnh nền: {Math.round((debugInfo.calibProgress ?? 0) * 100)}% (nhìn tự nhiên ~5s)
                  </div>
                )}
                {DEBUG_BARS.map(({ key, label, color, mark }) => {
                  const v = Math.max(0, Math.min(1, Number(debugInfo[key]) || 0))
                  return (
                    <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                      <span style={{ width: 56, opacity: 0.9 }}>{label}</span>
                      <div style={{ position: 'relative', flex: 1, height: 9, background: 'rgba(255,255,255,0.18)', borderRadius: 3 }}>
                        <div style={{ width: `${v * 100}%`, height: '100%', background: color, borderRadius: 3, transition: 'width 0.25s' }} />
                        <div title={`Ngưỡng ${Math.round(mark * 100)}%`} style={{ position: 'absolute', left: `${mark * 100}%`, top: -2, bottom: -2, width: 1.5, background: '#fff', opacity: 0.8 }} />
                      </div>
                      <span style={{ width: 34, textAlign: 'right' }}>{Math.round(v * 100)}%</span>
                    </div>
                  )
                })}
                {Array.isArray(debugInfo.cues) && debugInfo.cues.length > 0 && (
                  <div style={{ marginTop: 6, opacity: 0.85 }}>cues: {debugInfo.cues.slice(0, 3).join(', ')}</div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    )
  }

  const canCalibrate = streamActive && (!USE_CLIENT_AI || (aiStatus === 'ready' && framingInfo.hasFace))

  return (
    <>
      {!isSetupLayout && renderDebugPanel()}
      {/* Giữ nguyên 1 cây DOM cho thẻ <video> xuyên suốt setup -> calibrating -> watching để webcam không bị chớp tắt */}
      <div className={`camera-stage-root ${isSetupLayout ? 'is-setup-backdrop' : 'is-pip-mode'}`}>
        {isSetupLayout && (
          <div className="camera-setup-header">
            <span className="camera-setup-eyebrow">
              <Camera size={14} />
              {stage === 'calibrating' ? 'Bước 2/2 • Đang hiệu chỉnh 5 giây' : 'Bước 1/2 • Căn chỉnh tư thế trước khi học'}
            </span>
            <h4 className="camera-setup-heading">
              {stage === 'calibrating'
                ? 'Giữ nguyên tư thế & nhìn thẳng màn hình'
                : 'Đưa cả phần thân trên tới đầu vào giữa khung'}
            </h4>
          </div>
        )}

        <div
          ref={wrapperRef}
          className={
            isSetupLayout
              ? `camera-preview-wrapper is-setup-stage ${stage === 'calibrating' ? 'is-calibrating' : framingInfo.ready ? 'is-ready' : 'is-adjusting'}`
              : `camera-preview-wrapper ${isDragging ? 'is-dragging' : ''}`
          }
          style={
            isSetupLayout
              ? undefined
              : {
                  display: permissionGranted && streamActive ? 'block' : 'none',
                  ...(position
                    ? { left: `${position.x}px`, top: `${position.y}px` }
                    : { bottom: '56px', right: '14px' }),
                }
          }
          onMouseDown={isSetupLayout ? undefined : handleMouseDown}
          onTouchStart={isSetupLayout ? undefined : handleTouchStart}
          title={isSetupLayout ? undefined : 'Nhấn giữ và kéo để di chuyển camera'}
        >
          {!isSetupLayout && (
            <div className="camera-preview-handle">
              <GripHorizontal size={14} />
            </div>
          )}

          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            className={`camera-preview-video ${isSetupLayout ? 'is-mirrored' : ''}`}
          />

          {isSetupLayout && !streamActive && (
            <div className="camera-setup-loading">
              {cameraError ? (
                <>
                  <AlertCircle size={28} style={{ color: '#f87171' }} />
                  <span>{cameraError}</span>
                  <button type="button" className="btn secondary sm" onClick={startCamera}>
                    Thử mở lại Camera
                  </button>
                </>
              ) : (
                <>
                  <span className="camera-setup-spinner" />
                  <span>Đang khởi động webcam...</span>
                </>
              )}
            </div>
          )}

          {isSetupLayout && streamActive && (
            <svg
              className="camera-silhouette-svg"
              viewBox="0 0 400 300"
              preserveAspectRatio="xMidYMid slice"
              aria-hidden="true"
            >
              {/* Vòng oval căn đầu & mặt */}
              <ellipse cx="200" cy="96" rx="46" ry="58" className="silhouette-stroke" />
              {/* Đường vai & phần thân trên */}
              <path
                d="M 174 152 Q 174 174 152 184 L 106 202 Q 74 216 68 258 L 62 300 L 338 300 L 332 258 Q 326 216 294 202 L 248 184 Q 226 174 226 152"
                className="silhouette-stroke"
              />
              {/* 4 góc khung ngắm */}
              <path d="M 38 62 L 38 30 L 70 30" className="silhouette-corner" />
              <path d="M 330 30 L 362 30 L 362 62" className="silhouette-corner" />
              <path d="M 38 238 L 38 270 L 70 270" className="silhouette-corner" />
              <path d="M 330 270 L 362 270 L 362 238" className="silhouette-corner" />
            </svg>
          )}

          {stage === 'calibrating' && streamActive && (
            <CalibrationCountdownOverlay
              progress={calibState.progress}
              hasFace={calibState.hasFace}
            />
          )}
        </div>

        {isSetupLayout && (
          <div className="camera-setup-footer">
            <div
              className={`camera-posture-pill ${
                stage === 'calibrating'
                  ? 'is-calibrating'
                  : !streamActive || aiStatus !== 'ready'
                    ? 'is-loading'
                    : framingInfo.ready
                      ? 'is-ready'
                      : 'is-warn'
              }`}
            >
              {stage === 'calibrating' ? (
                <span>
                  {calibState.hasFace
                    ? `Đang đo 12 chỉ số khuôn mặt chuẩn: ${Math.round((calibState.progress || 0) * 100)}%`
                    : 'Không thấy mặt — hãy đưa mặt lại vào khung để tiếp tục đếm ngược'}
                </span>
              ) : !streamActive ? (
                <span>{cameraError ? 'Không mở được webcam' : 'Đang xin quyền webcam...'}</span>
              ) : aiStatus === 'loading' ? (
                <span>Đang tải mô hình MediaPipe WASM (~11MB lần đầu)...</span>
              ) : aiStatus === 'error' ? (
                <span>Không tải được AI WASM. Kiểm tra mạng hoặc xem video không dùng camera.</span>
              ) : (
                <span>{framingInfo.hint}</span>
              )}
            </div>

            <div className="camera-setup-actions">
              {stage === 'setup' ? (
                <>
                  <button
                    type="button"
                    className="btn primary"
                    disabled={!canCalibrate}
                    onClick={() => onStartCalibration?.()}
                  >
                    <RotateCcw size={16} />
                    Hiệu chỉnh (5s) &amp; Bắt đầu học
                  </button>
                  {onSkipCamera && (
                    <button
                      type="button"
                      className="btn secondary"
                      onClick={() => onSkipCamera?.()}
                    >
                      Xem không dùng Camera
                    </button>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  className="btn secondary"
                  onClick={() => onCancelCalibration?.()}
                >
                  Chỉnh lại tư thế
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      <canvas ref={canvasRef} style={{ display: 'none' }} />

      {/* 2. Badge hiển thị trạng thái AI thời gian thực (chỉ hiện khi đang xem video) */}
      {!isSetupLayout && permissionGranted && streamActive && (
        <div className="camera-status-overlay">
          {renderLearningStateBadge()}
          {focusScore != null && (
            <div className="learning-state-pill" style={{ borderColor: 'rgba(255,255,255,0.2)', fontSize: '11px', color: '#e2e8f0' }}>
              <span>Độ tập trung: <strong>{focusScore.toFixed(0)}%</strong></span>
            </div>
          )}
          {active && capturingCount > 0 && (
            <span className="capturing-indicator">● AI Đang phân tích ({capturingCount}/{BATCH_SIZE})</span>
          )}
        </div>
      )}
    </>
  )
}

function CalibrationCountdownOverlay({ progress = 0, hasFace = true }) {
  const clamped = Math.max(0, Math.min(1, Number(progress) || 0))
  const remainingSec = Math.max(1, Math.ceil(5 * (1 - clamped)))
  const radius = 34
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference * (1 - clamped)

  return (
    <div className="camera-calib-countdown-overlay">
      <div className="camera-calib-ring-wrap">
        <svg className="camera-calib-ring" viewBox="0 0 84 84">
          <circle cx="42" cy="42" r={radius} className="camera-calib-ring-track" />
          <circle
            cx="42"
            cy="42"
            r={radius}
            className="camera-calib-ring-fill"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
          />
        </svg>
        <span className="camera-calib-number">{remainingSec}</span>
      </div>
      <span className="camera-calib-caption">
        {hasFace ? 'Đang lấy mẫu chuẩn...' : 'Vui lòng giữ mặt trong khung'}
      </span>
    </div>
  )
}
