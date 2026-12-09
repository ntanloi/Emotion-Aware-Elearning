/**
 * Chuyển đổi 1:1 từ ai-service/app/emotion_core/models_ml.py.
 * Chạy 2 model logistic regression (smile.json, lookaway.json) thuần JS.
 */

export const SMILE_FEATURES = ['d_mouth_w', 'd_lift', 'd_cheek', 'd_mar', 'ear_ratio']
export const LOOK_FEATURES = ['abs_yaw', 'abs_gaze_x', 'abs_gaze_y', 'abs_pitch']

export function smileVector(f, ref) {
  return [
    f.mouth_w - ref.mouth_w,
    f.lift - ref.lift,
    f.cheek - ref.cheek,
    f.mar - ref.mar,
    f.ear / Math.max(ref.ear, 1e-6),
  ]
}

export function lookVector(f, ref) {
  return [
    Math.abs(f.yaw - ref.yaw),
    Math.abs(f.gaze_x - ref.gaze_x),
    Math.abs(f.gaze_y - ref.gaze_y),
    Math.abs(f.pitch - ref.pitch),
  ]
}

export const VECTORS = {
  smile: smileVector,
  look: lookVector,
}

export class LinearModel {
  constructor(kind, mean, std, coef, intercept, threshold = 0.5) {
    if (!VECTORS[kind]) {
      throw new Error(`Unsupported LinearModel kind: ${kind}`)
    }
    this.kind = kind
    this.mean = mean.map(Number)
    this.std = std.map((s) => {
      const v = Number(s)
      return v < 1e-9 ? 1.0 : v
    })
    this.coef = coef.map(Number)
    this.intercept = Number(intercept)
    this.threshold = Number(threshold)
  }

  static fromDict(d) {
    return new LinearModel(
      d.kind,
      d.mean,
      d.std,
      d.coef,
      d.intercept,
      d.threshold ?? 0.5,
    )
  }

  prob(f, ref) {
    const vec = VECTORS[this.kind](f, ref)
    let z = this.intercept
    for (let i = 0; i < vec.length; i++) {
      const normalized = (vec[i] - this.mean[i]) / this.std[i]
      z += normalized * this.coef[i]
    }
    const clampedZ = Math.max(-30.0, Math.min(30.0, z))
    return 1.0 / (1.0 + Math.exp(-clampedZ))
  }

  hit(f, ref) {
    return this.prob(f, ref) >= this.threshold
  }
}

/**
 * Khởi tạo map `{ smile, look }` từ object JSON (trả về null nếu model lỗi/thiếu).
 */
export function createLinearModels({ smile = null, look = null } = {}) {
  const out = { smile: null, look: null }
  const entries = [
    ['smile', smile],
    ['look', look],
  ]
  for (const [key, data] of entries) {
    if (!data) continue
    try {
      out[key] = LinearModel.fromDict(data)
    } catch (err) {
      console.warn(`[modelsMl] Không nạp được model ${key}:`, err)
    }
  }
  return out
}
