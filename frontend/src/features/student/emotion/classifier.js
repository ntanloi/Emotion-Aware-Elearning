/**
 * Chuyển đổi 1:1 từ ai-service/app/emotion_core/classifier.py.
 * Giữ nguyên toàn bộ 20 ngưỡng tinh chỉnh (CONFIG), hiệu chỉnh nền cá nhân 5 giây,
 * cửa sổ trượt, làm mượt hàm mũ, và giữ trạng thái chống nhiễu (hysteresis).
 */

export const CONFIG = Object.freeze({
  window_sec: 1.2,
  hold_sec: 0.15,
  release_hold_sec: 0.35,
  away_after_sec: 1.0,
  smooth_tau: 0.10,
  bored_threshold: 0.38,
  interested_threshold: 0.50,
  smile_frac_full: 0.50,
  confused_threshold: 0.20,
  focus_gain: 1.55,
  ear_closed_ratio: 0.75,
  brow_noise_frac: 0.18,
  normal_blink_frac: 0.08,
  yawn_mar: 0.50,
  yaw_off: 0.12,
  pitch_off: 0.15,
  pitch_down: 0.12,
  gaze_off: 0.17,
  brow_ratio: 0.93,
  tilt_deg: 10.0,
})

export const CUE_NAMES = Object.freeze({
  eye: 'eyes closing',
  yawn: 'yawning',
  down: 'head down',
  off: 'looking away',
  chin: 'hand on chin/mouth',
  head: 'hand on head',
  brow: 'brow furrowed',
  tilt: 'head tilted',
  smile: 'smiling',
})

export const DEFAULT_BASELINE = Object.freeze({
  ear: 0.28,
  mar: 0.05,
  brow_gap: 0.17,
  brow_eye: 0.07,
  yaw: 0.0,
  pitch: 0.55,
  roll: 0.0,
  gaze_x: 0.0,
  gaze_y: 0.0,
  mouth_w: 0.0,
  lift: 0.0,
  cheek: 0.0,
})

export function createBaseline(overrides = {}) {
  return { ...DEFAULT_BASELINE, ...overrides }
}

function clamp01(x) {
  return Math.max(0.0, Math.min(1.0, x))
}

function median(values) {
  if (!values.length) return 0.0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 1
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2
}

/** Thu thập vài giây đầu (người dùng nhìn màn hình tự nhiên) để lấy baseline cá nhân. */
export class Calibrator {
  constructor(seconds = 5.0, minSamples = 10) {
    this.seconds = seconds
    this.minSamples = minSamples
    this.reset()
  }

  reset() {
    this.t0 = null
    this.samples = []
    this.done = false
  }

  progress(t) {
    if (this.t0 === null) return 0.0
    return Math.min(1.0, (t - this.t0) / this.seconds)
  }

  add(t, f) {
    if (this.t0 === null) this.t0 = t
    this.samples.push(f)
    if (t - this.t0 >= this.seconds && this.samples.length >= this.minSamples) {
      this.done = true
    }
    return this.done
  }

  result() {
    const out = {}
    for (const k of Object.keys(DEFAULT_BASELINE)) {
      out[k] = Number(median(this.samples.map((s) => s[k])))
    }
    return out
  }
}

export class EngagementClassifier {
  constructor(baseline, cfg = {}, models = null) {
    this.b = createBaseline(baseline)
    this.ref = { ...this.b }
    const ml = models || {}
    this.mSmile = ml.smile ?? null
    this.mLook = ml.look ?? null
    this.cfg = { ...CONFIG, ...cfg }
    this.win = []
    this.state = 'FOCUSED'
    this._cand = 'FOCUSED'
    this._candSince = 0.0
    this._lastSeen = null
    this._lastT = null
    this.smooth = { bored: 0.0, confused: 0.0, interested: 0.0 }
    this.last = {
      state: 'FOCUSED',
      scores: { focused: 1.0, interested: 0.0, confused: 0.0, bored: 0.0 },
      cues: [],
    }
  }

  _stats() {
    const c = this.cfg
    const b = this.b
    const fs = this.win
    const n = Math.max(1, fs.length)
    const frac = (pred) => {
      let count = 0
      for (let i = 0; i < fs.length; i++) {
        if (pred(fs[i].f)) count += 1
      }
      return count / n
    }

    const gazeOff = (f) => Math.hypot(f.gaze_x - b.gaze_x, 0.5 * (f.gaze_y - b.gaze_y))
    const isOff = (f) =>
      Math.abs(f.yaw - b.yaw) > c.yaw_off ||
      Math.abs(f.pitch - b.pitch) > c.pitch_off ||
      gazeOff(f) > c.gaze_off ||
      (this.mLook !== null && this.mLook.hit(f, this.ref))

    return {
      eye: Math.max(0.0, frac((f) => f.ear < c.ear_closed_ratio * b.ear) - c.normal_blink_frac),
      yawn: frac((f) => f.mar > Math.max(c.yawn_mar, 4 * b.mar)),
      down: frac((f) => f.pitch - b.pitch > c.pitch_down),
      off: frac(isOff),
      chin: frac((f) => f.hand === 'chin'),
      head: frac((f) => f.hand === 'head'),
      brow: Math.max(
        0.0,
        frac((f) => f.brow_gap < c.brow_ratio * b.brow_gap || f.brow_eye < c.brow_ratio * b.brow_eye) -
          c.brow_noise_frac,
      ),
      tilt: frac((f) => Math.abs(f.roll - b.roll) > c.tilt_deg),
      smile: frac((f) => this.mSmile !== null && this.mSmile.hit(f, this.ref)),
    }
  }

  _score(s) {
    const partsB = {
      eye: 0.25 * clamp01(s.eye / 0.30),
      yawn: 0.25 * clamp01(s.yawn / 0.15),
      down: 0.20 * clamp01(s.down / 0.50),
      off: 0.25 * clamp01(s.off / 0.60),
      chin: 0.05 * clamp01(s.chin / 0.50),
    }
    const rawPartsC = {
      brow: 0.55 * clamp01(s.brow / 0.30),
      head: 0.30 * clamp01(s.head / 0.25),
      chin: 0.20 * clamp01(s.chin / 0.40),
      tilt: 0.20 * clamp01(s.tilt / 0.50),
    }
    // Bối rối chỉ có nghĩa khi vẫn đang nhìn màn hình
    const k = 1.0 - 0.6 * clamp01(s.off)
    const partsC = {}
    let confused = 0.0
    for (const [name, val] of Object.entries(rawPartsC)) {
      const scaled = val * k
      partsC[name] = scaled
      confused += scaled
    }

    let bored = 0.0
    for (const val of Object.values(partsB)) bored += val

    const interested = clamp01(s.smile / this.cfg.smile_frac_full)
    return { bored, partsB, confused, partsC, interested }
  }

  update(t, f) {
    const c = this.cfg
    const dt = this._lastT === null ? 0.0 : Math.max(0.0, t - this._lastT)
    this._lastT = t

    if (f === null || f === undefined) {
      if (this._lastSeen !== null && t - this._lastSeen > c.away_after_sec) {
        this.state = 'AWAY'
        this.last = {
          state: 'AWAY',
          scores: { focused: 0.0, interested: 0.0, confused: 0.0, bored: 0.0 },
          cues: ['no face'],
        }
      }
      return this.last
    }

    this._lastSeen = t
    if (this.state === 'AWAY') {
      this.state = 'FOCUSED'
      this._cand = 'FOCUSED'
      this._candSince = t
    }

    this.win.push({ t, f })
    while (this.win.length > 0 && t - this.win[0].t > c.window_sec) {
      this.win.shift()
    }

    const s = this._stats()
    const { bored, partsB, confused, partsC, interested } = this._score(s)

    const a = dt > 0 ? 1.0 - Math.exp(-dt / c.smooth_tau) : 1.0
    this.smooth.bored += a * (bored - this.smooth.bored)
    this.smooth.confused += a * (confused - this.smooth.confused)
    this.smooth.interested += a * (interested - this.smooth.interested)
    const sb = this.smooth.bored
    const sc = this.smooth.confused
    const si = this.smooth.interested

    let cand = 'FOCUSED'
    if (sb >= c.bored_threshold && sb >= sc) {
      cand = 'BORED'
    } else if (sc >= c.confused_threshold) {
      cand = 'CONFUSED'
    } else if (si >= c.interested_threshold) {
      cand = 'INTERESTED'
    }

    if (cand !== this._cand) {
      this._cand = cand
      this._candSince = t
    }
    const hold = cand === 'FOCUSED' ? c.release_hold_sec : c.hold_sec
    if (cand !== this.state && t - this._candSince >= hold) {
      this.state = cand
    }

    const parts =
      this.state === 'BORED'
        ? partsB
        : this.state === 'CONFUSED'
          ? partsC
          : this.state === 'INTERESTED'
            ? { smile: si }
            : {}

    const cues = Object.entries(parts)
      .filter(([, val]) => val > 0.05)
      .sort((aEntry, bEntry) => bEntry[1] - aEntry[1])
      .map(([key]) => CUE_NAMES[key])

    const scores = {
      focused: clamp01(1.0 - c.focus_gain * Math.max(sb, sc)),
      interested: clamp01(si),
      confused: clamp01(sc),
      bored: clamp01(sb),
    }

    this.last = { state: this.state, scores, cues }
    return this.last
  }
}
