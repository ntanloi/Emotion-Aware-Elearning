/**
 * Engine MediaPipe WebAssembly chạy trực tiếp trên trình duyệt học viên.
 * Thay thế lời gọi /v1/predict-batch sang Docker ai-service bằng FaceLandmarker + HandLandmarker WASM,
 * giữ nguyên 100% logic trích xuất đặc trưng và mô hình ML từ Python.
 */
import { FaceLandmarker, FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision'
import { extractFeatures } from './features.js'
import { evaluateSetupFraming } from './setupFraming.js'
import { createLinearModels } from './modelsMl.js'
import { ClientEmotionSession } from './emotionSession.js'
import smileModelJson from './models/smile.json'
import lookawayModelJson from './models/lookaway.json'

const DEFAULT_WASM_URL =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm'
const DEFAULT_FACE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task'
const DEFAULT_HAND_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'

const env = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {}
const WASM_URL = env.VITE_MEDIAPIPE_WASM_URL || DEFAULT_WASM_URL
const FACE_MODEL_URL = env.VITE_MEDIAPIPE_FACE_MODEL_URL || DEFAULT_FACE_MODEL_URL
const HAND_MODEL_URL = env.VITE_MEDIAPIPE_HAND_MODEL_URL || DEFAULT_HAND_MODEL_URL

let detectorsPromise = null
let cachedDetectors = null
let cachedModels = null
let lastFaceTsMs = 0
let lastHandTsMs = 0

function getLinearModels() {
  if (!cachedModels) {
    cachedModels = createLinearModels({
      smile: smileModelJson,
      look: lookawayModelJson,
    })
  }
  return cachedModels
}

async function createWithDelegateFallback(factory, vision, optionsBuilder) {
  try {
    return await factory.createFromOptions(vision, optionsBuilder('GPU'))
  } catch (gpuErr) {
    console.warn('[mediapipeEngine] GPU delegate không khả dụng, chuyển sang CPU:', gpuErr?.message || gpuErr)
    return await factory.createFromOptions(vision, optionsBuilder('CPU'))
  }
}

/**
 * Nạp MediaPipe WASM và 2 model landmark (cache singleton suốt vòng đời tab).
 * @returns {Promise<{faceLandmarker: FaceLandmarker, handLandmarker: HandLandmarker}>}
 */
export async function initMediaPipeDetectors() {
  if (cachedDetectors) return cachedDetectors
  if (detectorsPromise) return detectorsPromise

  detectorsPromise = (async () => {
    const vision = await FilesetResolver.forVisionTasks(WASM_URL)
    const [faceLandmarker, handLandmarker] = await Promise.all([
      createWithDelegateFallback(FaceLandmarker, vision, (delegate) => ({
        baseOptions: { modelAssetPath: FACE_MODEL_URL, delegate },
        runningMode: 'VIDEO',
        numFaces: 1,
        minFaceDetectionConfidence: 0.5,
        minFacePresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
        outputFaceBlendshapes: false,
        outputFacialTransformationMatrixes: false,
      })),
      createWithDelegateFallback(HandLandmarker, vision, (delegate) => ({
        baseOptions: { modelAssetPath: HAND_MODEL_URL, delegate },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.5,
        minHandPresenceConfidence: 0.5,
        minTrackingConfidence: 0.5,
      })),
    ])

    cachedDetectors = { faceLandmarker, handLandmarker }
    return cachedDetectors
  })().catch((err) => {
    detectorsPromise = null
    throw err
  })

  return detectorsPromise
}

/** Kiểm tra engine MediaPipe WASM đã sẵn sàng chưa. */
export function isMediaPipeReady() {
  return cachedDetectors !== null
}

/** Tạo một phiên phân loại mới (có sẵn 2 model smile.json & lookaway.json). */
export function createEmotionSession(options = {}) {
  return new ClientEmotionSession({
    models: getLinearModels(),
    ...options,
  })
}

/**
 * Chạy suy luận trên 1 khung hình `<video>` hoặc `<canvas>` và cập nhật phiên cảm xúc.
 * Đảm bảo timestamp truyền vào MediaPipe VIDEO mode luôn tăng nghiêm ngặt.
 * Đặt `options.previewOnly = true` ở bước setup tư thế để chỉ kiểm tra khung mặt mà chưa khởi động Calibrator.
 */
export function analyzeVideoFrame(source, session, nowMs = performance.now(), options = {}) {
  if (!cachedDetectors) {
    throw new Error('MediaPipe detectors chưa được khởi tạo. Gọi initMediaPipeDetectors() trước.')
  }
  const w = source?.videoWidth || source?.width || 0
  const h = source?.videoHeight || source?.height || 0
  if (!source || w <= 0 || h <= 0) return null
  if (typeof HTMLVideoElement !== 'undefined' && source instanceof HTMLVideoElement && source.readyState < 2) {
    return null
  }

  const faceTs = Math.max(lastFaceTsMs + 1, Math.round(nowMs))
  lastFaceTsMs = faceTs

  const faceRes = cachedDetectors.faceLandmarker.detectForVideo(source, faceTs)
  const faceLandmarks = faceRes?.faceLandmarks?.[0] || null
  const framing = evaluateSetupFraming(faceLandmarks)

  if (options?.previewOnly) {
    return { framing, hasFace: framing.hasFace, previewOnly: true }
  }

  let feat = null
  if (faceLandmarks) {
    const handTs = Math.max(lastHandTsMs + 1, faceTs)
    lastHandTsMs = handTs
    const handRes = cachedDetectors.handLandmarker.detectForVideo(source, handTs)
    feat = extractFeatures(faceLandmarks, handRes?.landmarks || [], w, h)
  }

  return {
    ...session.predictFeatures(feat, faceTs / 1000),
    framing,
  }
}
