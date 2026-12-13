import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  BROW_INNER,
  BROW_MID,
  CHEEK_L,
  CHEEK_R,
  CHIN,
  EYE_A,
  EYE_A_LIDS,
  EYE_B,
  EYE_B_LIDS,
  IRIS_1,
  IRIS_2,
  MOUTH_BOTTOM,
  MOUTH_LEFT,
  MOUTH_RIGHT,
  MOUTH_TOP,
  NOSE_TIP,
  createFrameFeatures,
  extractFeatures,
} from '../features.js'
import { LinearModel, createLinearModels } from '../modelsMl.js'
import {
  Calibrator,
  CONFIG,
  DEFAULT_BASELINE,
  EngagementClassifier,
} from '../classifier.js'
import {
  CALIB_MIN_SAMPLES,
  CALIB_SECONDS,
  ClientEmotionSession,
  EMOTIONS,
} from '../emotionSession.js'
import { evaluateSetupFraming } from '../setupFraming.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const modelsDir = path.resolve(__dirname, '..', 'models')
const smileJson = JSON.parse(fs.readFileSync(path.join(modelsDir, 'smile.json'), 'utf8'))
const lookJson = JSON.parse(fs.readFileSync(path.join(modelsDir, 'lookaway.json'), 'utf8'))
const realModels = createLinearModels({ smile: smileJson, look: lookJson })

const B = { ...DEFAULT_BASELINE }
const NO_ML = {}

// Model giả lập khớp với ai-service/tests/test_emotion_core.py
const SMILE = new LinearModel('smile', [0, 0, 0, 0, 0], [1, 1, 1, 1, 1], [20, 0, 0, 0, 0], -1.0)
const LOOK = new LinearModel('look', [0, 0, 0, 0], [1, 1, 1, 1], [30, 0, 0, 0], -2.0)

function frame(kw = {}) {
  return createFrameFeatures({
    ear: B.ear,
    mar: B.mar,
    brow_gap: B.brow_gap,
    brow_eye: B.brow_eye,
    yaw: B.yaw,
    pitch: B.pitch,
    roll: B.roll,
    gaze_x: B.gaze_x,
    gaze_y: B.gaze_y,
    hand: null,
    ...kw,
  })
}

function runSim(make, models = NO_ML, seconds = 12, fps = 15, cfg = {}) {
  const clf = new EngagementClassifier(B, cfg, models)
  let last = null
  const steps = Math.floor(seconds * fps)
  for (let i = 0; i < steps; i++) {
    last = clf.update(i / fps, make(i / fps, i))
  }
  return last
}

function makeSyntheticFaceLandmarks(overrides = {}) {
  const pts = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5, z: 0 }))
  const setPt = (idx, x, y) => {
    pts[idx] = { x, y, z: 0 }
  }

  // Khung mặt đối xứng: face_w = 0.40 (x từ 0.30 đến 0.70), y từ 0.25 đến 0.80
  setPt(CHEEK_L, 0.30, 0.50)
  setPt(CHEEK_R, 0.70, 0.50)
  setPt(NOSE_TIP, 0.50, 0.55)
  setPt(CHIN, 0.50, 0.80)

  // Mắt trái (EYE_A) & Mắt phải (EYE_B)
  setPt(EYE_A[0], 0.36, 0.40)
  setPt(EYE_A[1], 0.39, 0.388)
  setPt(EYE_A[2], 0.41, 0.388)
  setPt(EYE_A[3], 0.44, 0.40)
  setPt(EYE_A[4], 0.41, 0.412)
  setPt(EYE_A[5], 0.39, 0.412)
  setPt(EYE_A_LIDS[0], 0.40, 0.388)
  setPt(EYE_A_LIDS[1], 0.40, 0.412)
  setPt(IRIS_1, 0.40, 0.40)

  setPt(EYE_B[0], 0.56, 0.40)
  setPt(EYE_B[1], 0.59, 0.388)
  setPt(EYE_B[2], 0.61, 0.388)
  setPt(EYE_B[3], 0.64, 0.40)
  setPt(EYE_B[4], 0.61, 0.412)
  setPt(EYE_B[5], 0.59, 0.412)
  setPt(EYE_B_LIDS[0], 0.60, 0.388)
  setPt(EYE_B_LIDS[1], 0.60, 0.412)
  setPt(IRIS_2, 0.60, 0.40)

  // Lông mày & miệng
  setPt(BROW_INNER[0], 0.46, 0.33)
  setPt(BROW_INNER[1], 0.54, 0.33)
  setPt(BROW_MID[0], 0.40, 0.33)
  setPt(BROW_MID[1], 0.60, 0.33)
  setPt(MOUTH_LEFT, 0.43, 0.66)
  setPt(MOUTH_RIGHT, 0.57, 0.66)
  setPt(MOUTH_TOP, 0.50, 0.655)
  setPt(MOUTH_BOTTOM, 0.50, 0.665)

  // Đặt đỉnh trên vùng đầu để test bounding box bàn tay (y0 = 0.25)
  setPt(10, 0.50, 0.25)

  for (const [k, v] of Object.entries(overrides)) {
    setPt(Number(k), v.x, v.y)
  }
  return pts
}

// --- 13 test tương đương ai-service/tests/test_emotion_core.py ---

test('emotion_core: focused baseline stays FOCUSED', () => {
  const r = runSim(() => frame())
  assert.equal(r.state, 'FOCUSED')
})

test('emotion_core: bored yawn and head down', () => {
  const r = runSim(() => frame({ mar: 0.8, pitch: B.pitch + 0.2, ear: 0.18 }))
  assert.equal(r.state, 'BORED')
})

test('emotion_core: bored looking away and head down', () => {
  const r = runSim(() => frame({ yaw: 0.25, pitch: B.pitch + 0.2 }))
  assert.equal(r.state, 'BORED')
})

test('emotion_core: confused brow furrowed and hand on head', () => {
  const r = runSim(() => frame({ brow_gap: 0.13, brow_eye: 0.055, hand: 'head' }))
  assert.equal(r.state, 'CONFUSED')
})

test('emotion_core: confused chin + tilt + brow', () => {
  const r = runSim(() => frame({ hand: 'chin', roll: 15, brow_gap: 0.14 }))
  assert.equal(r.state, 'CONFUSED')
})

test('emotion_core: normal blinks stay FOCUSED', () => {
  const r = runSim((t) => frame({ ear: Math.trunc(t * 15) % 40 === 0 ? 0.1 : B.ear }))
  assert.equal(r.state, 'FOCUSED')
})

test('emotion_core: away after > away_after_sec without face', () => {
  const clf = new EngagementClassifier(B, {}, NO_ML)
  for (let i = 0; i < 30; i++) clf.update(i / 15, frame())
  let r = null
  for (let i = 30; i < 100; i++) r = clf.update(i / 15, null)
  assert.equal(r.state, 'AWAY')
  assert.deepEqual(r.cues, ['no face'])
})

test('emotion_core: hysteresis short glitch ignored', () => {
  const clf = new EngagementClassifier(B, {}, NO_ML)
  for (let i = 0; i < 60; i++) clf.update(i / 15, frame())
  for (let i = 60; i < 62; i++) {
    clf.update(i / 15, frame({ mar: 0.9, pitch: B.pitch + 0.2, ear: 0.15 }))
  }
  let r = null
  for (let i = 62; i < 90; i++) r = clf.update(i / 15, frame())
  assert.equal(r.state, 'FOCUSED')
})

test('emotion_core: realtime response under one second', () => {
  const clf = new EngagementClassifier(B, {}, NO_ML)
  for (let i = 0; i < 45; i++) clf.update(i / 15, frame())
  const tOn = 45 / 15
  let got = null
  for (let i = 45; i < 120; i++) {
    const r = clf.update(i / 15, frame({ mar: 0.9, pitch: B.pitch + 0.2, ear: 0.15 }))
    if (r.state === 'BORED') {
      got = i / 15 - tOn
      break
    }
  }
  assert.ok(got !== null && got <= 1.0, `Expected <= 1.0s, got ${got}`)
})

test('emotion_core: interested needs smile model', () => {
  const makeSmile = () => frame({ mouth_w: B.mouth_w + 0.10 })
  assert.equal(runSim(makeSmile, { smile: SMILE }).state, 'INTERESTED')
  assert.equal(runSim(makeSmile, NO_ML).state, 'FOCUSED')
})

test('emotion_core: interested does not beat bored', () => {
  const r = runSim(
    () => frame({ mouth_w: B.mouth_w + 0.10, mar: 0.8, pitch: B.pitch + 0.2, ear: 0.18 }),
    { smile: SMILE },
  )
  assert.equal(r.state, 'BORED')
})

test('emotion_core: lookaway model adds bored signal', () => {
  const makeLook = () => frame({ yaw: B.yaw + 0.10, pitch: B.pitch + 0.13 })
  assert.equal(runSim(makeLook, NO_ML).state, 'FOCUSED')
  assert.equal(runSim(makeLook, { look: LOOK }).state, 'BORED')
})

test('emotion_core: lookaway model ignores straight face', () => {
  const r = runSim(() => frame(), { look: LOOK, smile: SMILE })
  assert.equal(r.state, 'FOCUSED')
})

// --- 6 test 5fps với model thật smile.json + lookaway.json (test_engine_5fps.py) ---

test('engine_5fps: calibration finishes within 5s at 5fps and takes median', () => {
  const cal = new Calibrator(CALIB_SECONDS, CALIB_MIN_SAMPLES)
  const done = []
  for (let i = 0; i < 8 * 5; i++) {
    done.push(cal.add(i / 5, frame({ ear: 0.25 + (i % 3) * 0.02 })))
  }
  const firstTrue = done.indexOf(true)
  assert.ok(firstTrue >= 0 && firstTrue <= 5 * 5 + 1, `firstTrue=${firstTrue}`)
  const base = cal.result()
  assert.ok(Math.abs(base.ear - 0.27) < 1e-6, `Expected median 0.27, got ${base.ear}`)
})

test('engine_5fps: focused / bored / confused / glitch / away with real JSON models', () => {
  const FPS = 5
  assert.equal(runSim(() => frame(), realModels, 10, FPS, CONFIG).state, 'FOCUSED')
  assert.equal(
    runSim(() => frame({ mar: 0.8, pitch: B.pitch + 0.2, ear: 0.18 }), realModels, 10, FPS, CONFIG).state,
    'BORED',
  )
  assert.equal(
    runSim(() => frame({ hand: 'head', brow_gap: B.brow_gap * 0.8 }), realModels, 10, FPS, CONFIG).state,
    'CONFUSED',
  )

  const clfGlitch = new EngagementClassifier(B, CONFIG, realModels)
  const states = []
  for (let i = 0; i < 12 * FPS; i++) {
    const f = i === 25 ? frame({ mar: 0.8, pitch: B.pitch + 0.2, ear: 0.18 }) : frame()
    states.push(clfGlitch.update(i / FPS, f).state)
  }
  assert.ok(!states.slice(0, 25).includes('BORED'))
  assert.equal(states[states.length - 1], 'FOCUSED')

  const clfAway = new EngagementClassifier(B, CONFIG, realModels)
  for (let i = 0; i < 5 * FPS; i++) clfAway.update(i / FPS, frame())
  let awayRes = null
  for (let i = 5 * FPS; i < 8 * FPS; i++) awayRes = clfAway.update(i / FPS, null)
  assert.equal(awayRes.state, 'AWAY')
})

// --- Test hình học extractFeatures() & ClientEmotionSession ---

test('features: extracts symmetric geometry, yawn, gaze, and hand zones', () => {
  assert.equal(extractFeatures(null, [], 480, 360), null)
  assert.equal(extractFeatures([], [], 480, 360), null)
  assert.equal(extractFeatures(makeSyntheticFaceLandmarks(), [], 0, 360), null)

  const neutral = extractFeatures(makeSyntheticFaceLandmarks(), [], 480, 360)
  assert.ok(Math.abs(neutral.yaw) < 1e-6)
  assert.ok(Math.abs(neutral.roll) < 1e-6)
  assert.ok(Math.abs(neutral.gaze_x) < 1e-4)
  assert.equal(neutral.hand, null)
  assert.ok(neutral.mar < 0.1)

  const yawnFace = makeSyntheticFaceLandmarks({
    [MOUTH_TOP]: { x: 0.50, y: 0.62 },
    [MOUTH_BOTTOM]: { x: 0.50, y: 0.74 },
  })
  const yawnFeat = extractFeatures(yawnFace, [], 480, 360)
  const expectedYawnMar = (0.12 * 360) / (0.14 * 480)
  assert.ok(yawnFeat.mar > CONFIG.yawn_mar, `Expected yawn MAR > ${CONFIG.yawn_mar}, got ${yawnFeat.mar}`)
  assert.ok(Math.abs(yawnFeat.mar - expectedYawnMar) < 1e-5, `got ${yawnFeat.mar}`)

  // Tay trên đầu (>= 3 điểm nằm phía trên vùng mắt)
  const handHead = Array.from({ length: 21 }, (_, idx) => ({
    x: 0.45 + idx * 0.002,
    y: 0.22,
    z: 0,
  }))
  const headFeat = extractFeatures(makeSyntheticFaceLandmarks(), [handHead], 480, 360)
  assert.equal(headFeat.hand, 'head')

  // Tay chống cằm (>= 3 điểm phía dưới miệng)
  const handChin = Array.from({ length: 21 }, (_, idx) => ({
    x: 0.50 + idx * 0.001,
    y: 0.76,
    z: 0,
  }))
  const chinFeat = extractFeatures(makeSyntheticFaceLandmarks(), [handChin], 480, 360)
  assert.equal(chinFeat.hand, 'chin')

  // Tay áp má (>= 3 điểm nằm giữa mắt và miệng)
  const handCheek = Array.from({ length: 21 }, (_, idx) => ({
    x: 0.35 + idx * 0.002,
    y: 0.52,
    z: 0,
  }))
  const cheekFeat = extractFeatures(makeSyntheticFaceLandmarks(), [handCheek], 480, 360)
  assert.equal(cheekFeat.hand, 'cheek')

  // Nghiêng đầu -> roll khác 0 trong khoảng [-90, 90]
  const tiltedFace = makeSyntheticFaceLandmarks({
    [EYE_A[0]]: { x: 0.36, y: 0.37 },
    [EYE_B[3]]: { x: 0.64, y: 0.43 },
  })
  const tiltFeat = extractFeatures(tiltedFace, [], 480, 360)
  assert.ok(tiltFeat.roll > 8 && tiltFeat.roll <= 90, `Expected positive roll > 8 deg, got ${tiltFeat.roll}`)

  // Fallback nếu landmark chỉ có 468 điểm (không có iris)
  const noIris = extractFeatures(makeSyntheticFaceLandmarks().slice(0, 468), [], 480, 360)
  assert.equal(noIris.gaze_x, 0.0)
  assert.equal(noIris.gaze_y, 0.0)
})

test('session: ClientEmotionSession calibrates, formats payload contract, and recalibrates', () => {
  const session = new ClientEmotionSession({ models: realModels })
  const baseFeat = extractFeatures(makeSyntheticFaceLandmarks(), [], 480, 360)

  // Khung đầu đang hiệu chỉnh
  const cal0 = session.predictFeatures(baseFeat, 0.0)
  assert.equal(cal0.calibrating, true)
  assert.equal(cal0.learning_state, 'ENGAGED')
  assert.equal(cal0.confidence, 0.75)

  // Sau 5s với 5fps -> chốt baseline
  let latest = null
  for (let i = 1; i <= 26; i++) {
    latest = session.predictFeatures(baseFeat, i * 0.2)
  }
  assert.equal(session.calibrated, true)
  assert.equal(latest.calibrating, false)
  assert.equal(latest.learning_state, 'ENGAGED')
  assert.ok(latest.confidence >= 0.5 && latest.confidence <= 1.0)
  for (const emo of EMOTIONS) {
    assert.ok(Object.hasOwn(latest.raw_emotion_scores, emo), `Missing ${emo}`)
  }

  // Hiệu chỉnh lại
  session.recalibrate()
  assert.equal(session.calibrated, false)
  const afterReset = session.predictFeatures(null, 6.0)
  assert.equal(afterReset.calibrating, true)
})

test('setupFraming: validates upper-body & head alignment cues before calibration', () => {
  assert.equal(evaluateSetupFraming(null).issue, 'NO_FACE')
  assert.equal(evaluateSetupFraming([]).issue, 'NO_FACE')

  // Khung chuẩn đầu + thân trên (face_w = 0.22, mắt ở 0.30, cằm ở 0.51)
  const okFace = makeSyntheticFaceLandmarks({
    [CHEEK_L]: { x: 0.39, y: 0.34 },
    [CHEEK_R]: { x: 0.61, y: 0.34 },
    [NOSE_TIP]: { x: 0.50, y: 0.37 },
    [CHIN]: { x: 0.50, y: 0.51 },
    [EYE_A[0]]: { x: 0.42, y: 0.30 },
    [EYE_B[3]]: { x: 0.58, y: 0.30 },
  })
  const okRes = evaluateSetupFraming(okFace)
  assert.equal(okRes.hasFace, true)
  assert.equal(okRes.ready, true)
  assert.equal(okRes.issue, 'OK')

  // Ngồi quá sát webcam (face_w = 0.40) -> nhắc lùi ra để lộ phần thân trên
  assert.equal(evaluateSetupFraming(makeSyntheticFaceLandmarks()).issue, 'TOO_CLOSE')

  // Ngồi quá xa
  const farFace = makeSyntheticFaceLandmarks({
    [CHEEK_L]: { x: 0.46, y: 0.34 },
    [CHEEK_R]: { x: 0.54, y: 0.34 },
    [CHIN]: { x: 0.50, y: 0.42 },
    [EYE_A[0]]: { x: 0.47, y: 0.32 },
    [EYE_B[3]]: { x: 0.53, y: 0.32 },
  })
  assert.equal(evaluateSetupFraming(farFace).issue, 'TOO_FAR')

  // Đầu tụt quá thấp
  const lowFace = makeSyntheticFaceLandmarks({
    [CHEEK_L]: { x: 0.39, y: 0.60 },
    [CHEEK_R]: { x: 0.61, y: 0.60 },
    [CHIN]: { x: 0.50, y: 0.72 },
    [EYE_A[0]]: { x: 0.42, y: 0.56 },
    [EYE_B[3]]: { x: 0.58, y: 0.56 },
  })
  assert.equal(evaluateSetupFraming(lowFace).issue, 'TOO_LOW')

  // Lệch khỏi tâm ngang
  const offCenterFace = makeSyntheticFaceLandmarks({
    [CHEEK_L]: { x: 0.12, y: 0.34 },
    [CHEEK_R]: { x: 0.34, y: 0.34 },
    [CHIN]: { x: 0.23, y: 0.51 },
    [EYE_A[0]]: { x: 0.15, y: 0.30 },
    [EYE_B[3]]: { x: 0.31, y: 0.30 },
  })
  assert.equal(evaluateSetupFraming(offCenterFace).issue, 'OFF_CENTER')

  // Nghiêng đầu nhiều
  const tiltedFace = makeSyntheticFaceLandmarks({
    [CHEEK_L]: { x: 0.39, y: 0.34 },
    [CHEEK_R]: { x: 0.61, y: 0.34 },
    [CHIN]: { x: 0.50, y: 0.51 },
    [EYE_A[0]]: { x: 0.42, y: 0.26 },
    [EYE_B[3]]: { x: 0.58, y: 0.34 },
  })
  assert.equal(evaluateSetupFraming(tiltedFace).issue, 'TILTED')
})
