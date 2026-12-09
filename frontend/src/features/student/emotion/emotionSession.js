/**
 * Chuyển đổi 1:1 phần quản lý phiên hiệu chỉnh và định dạng kết quả từ ai-service/app/engine.py.
 * Không phụ thuộc DOM hay WebAssembly để chạy được cả trên trình duyệt lẫn Node test.
 */
import { Calibrator, CONFIG, EngagementClassifier } from './classifier.js'

export const MODEL_VERSION = 'mediapipe-rules-ml-v1.0-wasm'
export const CALIB_SECONDS = 5.0
export const CALIB_MIN_SAMPLES = 10
export const FRAME_SPACING_SEC = 0.2

export const STATE_MAP = Object.freeze({
  FOCUSED: ['ENGAGED', 'neutral'],
  INTERESTED: ['INTERESTED', 'happy'],
  CONFUSED: ['CONFUSED', 'fearful'],
  BORED: ['BORED', 'sad'],
  AWAY: ['NO_FACE', 'no_face'],
})

export const EMOTIONS = Object.freeze([
  'neutral',
  'happy',
  'sad',
  'angry',
  'fearful',
  'disgusted',
  'surprised',
])

function round4(val) {
  return Math.round(Number(val) * 10000) / 10000
}

export function buildPayload(state, emotion, conf, sc, cues = [], modelVersion = MODEL_VERSION) {
  const f = Number(sc.focused ?? 0.0)
  const i = Number(sc.interested ?? 0.0)
  const c = Number(sc.confused ?? 0.0)
  const b = Number(sc.bored ?? 0.0)

  const raw = {
    neutral: f,
    happy: i,
    fearful: c,
    sad: b,
    surprised: i * 0.3,
    angry: state !== 'NO_FACE' ? 0.02 : 0.0,
    disgusted: state !== 'NO_FACE' ? 0.02 : 0.0,
  }

  const rawEmotionScores = {}
  for (const key of EMOTIONS) {
    rawEmotionScores[key] = round4(raw[key] ?? 0.0)
  }

  return {
    learning_state: state,
    emotion_label: emotion,
    confidence: round4(conf),
    binary_states: {
      engaged: round4(Math.min(1.0, f + i)),
      bored: round4(b),
      confused: round4(c),
    },
    raw_emotion_scores: rawEmotionScores,
    cues: cues || [],
    model_version: modelVersion,
  }
}

export function formatCalibratingPayload(noFace, modelVersion = MODEL_VERSION) {
  if (noFace) {
    return buildPayload(
      'NO_FACE',
      'no_face',
      0.95,
      { focused: 0.0, interested: 0.0, confused: 0.0, bored: 0.0 },
      [],
      modelVersion,
    )
  }
  return buildPayload(
    'ENGAGED',
    'neutral',
    0.75,
    { focused: 0.75, interested: 0.0, confused: 0.0, bored: 0.0 },
    [],
    modelVersion,
  )
}

export function formatClassifierResult(res, modelVersion = MODEL_VERSION) {
  const [learningState, emotion] = STATE_MAP[res.state] || ['ENGAGED', 'neutral']
  const sc = res.scores
  let conf
  if (learningState === 'NO_FACE') {
    conf = 0.95
  } else {
    const strengthMap = {
      ENGAGED: sc.focused,
      INTERESTED: sc.interested,
      CONFUSED: sc.confused,
      BORED: sc.bored,
    }
    const strength = strengthMap[learningState] ?? 0.0
    // Backend loại mẫu confidence < 0.5 khỏi báo cáo -> ánh xạ độ mạnh 0..1 sang 0.5..1.0
    conf = 0.5 + 0.5 * Math.max(0.0, Math.min(1.0, strength))
  }
  return buildPayload(learningState, emotion, conf, sc, res.cues, modelVersion)
}

/** Bộ suy luận trạng thái học tập cho 1 phiên xem video (giữ baseline & làm mượt). */
export class ClientEmotionSession {
  constructor({
    models = { smile: null, look: null },
    cfg = {},
    calibSeconds = CALIB_SECONDS,
    calibMinSamples = CALIB_MIN_SAMPLES,
    modelVersion = MODEL_VERSION,
  } = {}) {
    this.models = models
    this.cfg = { ...CONFIG, ...cfg }
    this.calibSeconds = calibSeconds
    this.calibMinSamples = calibMinSamples
    this.modelVersion = modelVersion
    this.reset()
  }

  reset() {
    this.calib = new Calibrator(this.calibSeconds, this.calibMinSamples)
    this.clf = null
    this.lastSeen = null
    this.lastT = 0.0
    this.frames = 0
  }

  recalibrate() {
    this.calib.reset()
    this.clf = null
  }

  get calibrated() {
    return this.clf !== null
  }

  /**
   * Cập nhật 1 khung đặc trưng (hoặc null nếu không thấy mặt).
   * @param {object|null} feat Kết quả từ extractFeatures()
   * @param {number|null} tSec Thời điểm tăng dần theo giây (mặc định tự tính theo monotonic clock)
   */
  predictFeatures(feat, tSec = null) {
    const rawT = tSec === null || tSec === undefined ? performance.now() / 1000 : Number(tSec)
    const tNow = Math.max(rawT, this.lastT)
    this.lastT = tNow
    this.frames += 1

    if (feat !== null && feat !== undefined) {
      this.lastSeen = tNow
    }

    if (this.clf === null) {
      if (feat !== null && feat !== undefined && this.calib.add(tNow, feat)) {
        this.clf = new EngagementClassifier(this.calib.result(), this.cfg, this.models)
        return {
          ...formatClassifierResult(this.clf.update(tNow, feat), this.modelVersion),
          calibrating: false,
          calibProgress: 1.0,
        }
      }
      const gone =
        (feat === null || feat === undefined) &&
        ((this.lastSeen === null && this.frames >= 2) ||
          (this.lastSeen !== null && tNow - this.lastSeen > this.cfg.away_after_sec))
      return {
        ...formatCalibratingPayload(gone, this.modelVersion),
        calibrating: true,
        calibProgress: this.calib.progress(tNow),
      }
    }

    return {
      ...formatClassifierResult(this.clf.update(tNow, feat), this.modelVersion),
      calibrating: false,
      calibProgress: 1.0,
    }
  }
}
