/**
 * Chuyển đổi 1:1 từ ai-service/app/emotion_core/features.py.
 * Trích xuất đặc trưng hình học 2D từ 478 mốc khuôn mặt MediaPipe FaceLandmarker
 * và tối đa 2 bàn tay từ HandLandmarker. Không phụ thuộc ảnh màu/xám hay độ phân giải.
 */

export const EYE_A = [33, 160, 158, 133, 153, 144]
export const EYE_B = [362, 385, 387, 263, 373, 380]
export const EYE_A_LIDS = [159, 145]
export const EYE_B_LIDS = [386, 374]
export const IRIS_1 = 468
export const IRIS_2 = 473
export const MOUTH_TOP = 13
export const MOUTH_BOTTOM = 14
export const MOUTH_LEFT = 61
export const MOUTH_RIGHT = 291
export const NOSE_TIP = 4
export const CHIN = 152
export const CHEEK_L = 234
export const CHEEK_R = 454
export const BROW_INNER = [107, 336]
export const BROW_MID = [105, 334]
export const EYE_TOP_FOR_BROW = [159, 386]

const HAND_ZONES = ['head', 'chin', 'cheek']

/** Tạo đối tượng FrameFeatures chuẩn (giữ nguyên giá trị mặc định như dataclass Python). */
export function createFrameFeatures({
  ear,
  mar,
  brow_gap,
  brow_eye,
  yaw,
  pitch,
  roll,
  gaze_x,
  gaze_y,
  hand = null,
  mouth_w = 0.0,
  lift = 0.0,
  cheek = 0.0,
}) {
  return {
    ear,
    mar,
    brow_gap,
    brow_eye,
    yaw,
    pitch,
    roll,
    gaze_x,
    gaze_y,
    hand,
    mouth_w,
    lift,
    cheek,
  }
}

function dist(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1])
}

function eyeAspectRatio(p, idx) {
  const p1 = p[idx[0]]
  const p2 = p[idx[1]]
  const p3 = p[idx[2]]
  const p4 = p[idx[3]]
  const p5 = p[idx[4]]
  const p6 = p[idx[5]]
  return (dist(p2, p6) + dist(p3, p5)) / (2.0 * dist(p1, p4) + 1e-6)
}

function irisRatio(p, irisIdx, eye, lids) {
  const c = p[irisIdx]
  const ax = p[eye[0]][0]
  const bx = p[eye[3]][0]
  const x0 = ax <= bx ? ax : bx
  const x1 = ax <= bx ? bx : ax
  const top = p[lids[0]][1]
  const bot = p[lids[1]][1]
  const rx = (c[0] - x0) / (x1 - x0 + 1e-6)
  const ry = (c[1] - top) / (bot - top + 1e-6)
  return [rx, ry]
}

function computeGaze(p) {
  if (p.length < 478) return [0.0, 0.0]
  const ctrA = [
    (p[EYE_A[0]][0] + p[EYE_A[3]][0]) / 2,
    (p[EYE_A[0]][1] + p[EYE_A[3]][1]) / 2,
  ]
  const [iA, iB] = dist(p[IRIS_1], ctrA) < dist(p[IRIS_2], ctrA)
    ? [IRIS_1, IRIS_2]
    : [IRIS_2, IRIS_1]
  const [ax, ay] = irisRatio(p, iA, EYE_A, EYE_A_LIDS)
  const [bx, by] = irisRatio(p, iB, EYE_B, EYE_B_LIDS)
  return [(ax + bx) / 2 - 0.5, (ay + by) / 2 - 0.5]
}

function detectHandContact(p, handsPx) {
  if (!handsPx || handsPx.length === 0) return null

  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (let i = 0; i < p.length; i++) {
    const x = p[i][0]
    const y = p[i][1]
    if (x < x0) x0 = x
    if (x > x1) x1 = x
    if (y < y0) y0 = y
    if (y > y1) y1 = y
  }

  const fw = x1 - x0
  const fh = y1 - y0
  const mx = 0.12 * fw
  const my = 0.25 * fh
  const eyeY = (p[EYE_A[0]][1] + p[EYE_B[3]][1]) / 2
  const mouthY = p[MOUTH_BOTTOM][1]

  let best = null
  let bestN = 0
  for (const h of handsPx) {
    const votes = { head: 0, chin: 0, cheek: 0 }
    for (const pt of h) {
      if (pt[0] >= x0 - mx && pt[0] <= x1 + mx && pt[1] >= y0 - my && pt[1] <= y1 + 0.1 * fh) {
        if (pt[1] < eyeY - 0.05 * fh) {
          votes.head += 1
        } else if (pt[1] > mouthY - 0.02 * fh) {
          votes.chin += 1
        } else {
          votes.cheek += 1
        }
      }
    }
    const n = votes.head + votes.chin + votes.cheek
    if (n >= 3 && n > bestN) {
      // Giữ đúng thứ tự ưu tiên khi hòa điểm như Python max(votes, key=votes.get)
      let topZone = HAND_ZONES[0]
      for (let z = 1; z < HAND_ZONES.length; z++) {
        const key = HAND_ZONES[z]
        if (votes[key] > votes[topZone]) topZone = key
      }
      best = topZone
      bestN = n
    }
  }
  return best
}

function toPixelPoints(landmarks, w, h) {
  const list = Array.isArray(landmarks) ? landmarks : landmarks?.landmark
  if (!Array.isArray(list)) return null
  return list.map((lm) => [lm.x * w, lm.y * h])
}

/**
 * Trích xuất đặc trưng từ kết quả MediaPipe Tasks Vision hoặc đối tượng landmark tương đương.
 * @param {Array<{x:number,y:number}>|{landmark:Array}} faceLandmarks
 * @param {Array<Array<{x:number,y:number}>>|null} handsLandmarks
 * @param {number} w Chiều rộng khung hình (px)
 * @param {number} h Chiều cao khung hình (px)
 */
export function extractFeatures(faceLandmarks, handsLandmarks, w, h) {
  if (!w || !h || w <= 0 || h <= 0) return null
  const p = toPixelPoints(faceLandmarks, w, h)
  if (!p || p.length < 468) return null

  const faceW = dist(p[CHEEK_L], p[CHEEK_R]) + 1e-6
  const ear = (eyeAspectRatio(p, EYE_A) + eyeAspectRatio(p, EYE_B)) / 2
  const mar = dist(p[MOUTH_TOP], p[MOUTH_BOTTOM]) / (dist(p[MOUTH_LEFT], p[MOUTH_RIGHT]) + 1e-6)

  const brow_gap = dist(p[BROW_INNER[0]], p[BROW_INNER[1]]) / faceW
  const brow_eye = (
    dist(p[BROW_MID[0]], p[EYE_TOP_FOR_BROW[0]]) +
    dist(p[BROW_MID[1]], p[EYE_TOP_FOR_BROW[1]])
  ) / 2 / faceW

  const yaw = (p[NOSE_TIP][0] - (p[CHEEK_L][0] + p[CHEEK_R][0]) / 2) / faceW
  const eyeMid = [
    (p[EYE_A[0]][0] + p[EYE_B[3]][0]) / 2,
    (p[EYE_A[0]][1] + p[EYE_B[3]][1]) / 2,
  ]
  const pitch = (p[NOSE_TIP][1] - eyeMid[1]) / (p[CHIN][1] - eyeMid[1] + 1e-6)
  const dx = p[EYE_B[3]][0] - p[EYE_A[0]][0]
  const dy = p[EYE_B[3]][1] - p[EYE_A[0]][1]
  let roll = (Math.atan2(dy, dx) * 180) / Math.PI
  if (roll > 90) roll -= 180
  else if (roll < -90) roll += 180

  const [gaze_x, gaze_y] = computeGaze(p)

  const handsPx = []
  for (const hl of handsLandmarks || []) {
    const pts = toPixelPoints(hl, w, h)
    if (pts && pts.length > 0) handsPx.push(pts)
  }
  const hand = detectHandContact(p, handsPx)

  const mouth_w = dist(p[MOUTH_LEFT], p[MOUTH_RIGHT]) / faceW
  const lift = (
    (p[MOUTH_TOP][1] + p[MOUTH_BOTTOM][1]) / 2 -
    (p[MOUTH_LEFT][1] + p[MOUTH_RIGHT][1]) / 2
  ) / faceW
  const cheek = (
    dist(p[MOUTH_LEFT], p[EYE_A_LIDS[1]]) +
    dist(p[MOUTH_RIGHT], p[EYE_B_LIDS[1]])
  ) / 2 / faceW

  return createFrameFeatures({
    ear,
    mar,
    brow_gap,
    brow_eye,
    yaw,
    pitch,
    roll,
    gaze_x,
    gaze_y,
    hand,
    mouth_w,
    lift,
    cheek,
  })
}
