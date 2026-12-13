import { CHEEK_L, CHEEK_R, CHIN, EYE_A, EYE_B, NOSE_TIP } from './features.js'

/**
 * Kiểm tra tư thế khung hình (đầu & phần thân trên) từ các mốc FaceLandmarker chuẩn hóa [0..1].
 * Trả về trạng thái sẵn sàng và gợi ý tiếng Việt ngắn gọn cho bước Setup trước khi hiệu chỉnh.
 *
 * @param {Array<{x:number,y:number}>|{landmark:Array}|null} faceLandmarks
 */
export function evaluateSetupFraming(faceLandmarks) {
  const list = Array.isArray(faceLandmarks) ? faceLandmarks : faceLandmarks?.landmark
  if (!Array.isArray(list) || list.length < 468) {
    return {
      hasFace: false,
      ready: false,
      issue: 'NO_FACE',
      hint: 'Chưa thấy khuôn mặt. Hãy ngồi vào chính giữa khung hình để thấy từ thân trên tới đầu.',
    }
  }

  const cheekL = list[CHEEK_L]
  const cheekR = list[CHEEK_R]
  const nose = list[NOSE_TIP]
  const chin = list[CHIN]
  const eyeOuterL = list[EYE_A[0]]
  const eyeOuterR = list[EYE_B[3]]

  if (!cheekL || !cheekR || !nose || !chin || !eyeOuterL || !eyeOuterR) {
    return {
      hasFace: false,
      ready: false,
      issue: 'NO_FACE',
      hint: 'Chưa nhận diện đủ mốc khuôn mặt. Hãy hướng mặt thẳng về phía camera.',
    }
  }

  const faceCenterX = (cheekL.x + cheekR.x) / 2
  const eyeMidY = (eyeOuterL.y + eyeOuterR.y) / 2
  const faceWidthNorm = Math.hypot(cheekR.x - cheekL.x, cheekR.y - cheekL.y)

  let rollDeg = Math.abs((Math.atan2(eyeOuterR.y - eyeOuterL.y, eyeOuterR.x - eyeOuterL.x) * 180) / Math.PI)
  if (rollDeg > 90) {
    rollDeg = Math.abs(180 - rollDeg)
  }

  // Ngồi quá sát webcam -> không đủ khoảng trống phía dưới để HandLandmarker thấy vai/thân trên và tay chống cằm
  if (faceWidthNorm > 0.36 || chin.y > 0.78) {
    return {
      hasFace: true,
      ready: false,
      issue: 'TOO_CLOSE',
      hint: 'Bạn đang ngồi hơi sát. Hãy lùi ra một chút để lộ cả đầu và phần thân trên.',
    }
  }

  // Ngồi quá xa -> các mốc mắt/chân mày nhỏ, dễ nhiễu
  if (faceWidthNorm < 0.10) {
    return {
      hasFace: true,
      ready: false,
      issue: 'TOO_FAR',
      hint: 'Bạn đang ngồi hơi xa camera. Hãy tiến gần lại một chút.',
    }
  }

  // Đầu sát mép trên
  if (eyeMidY < 0.14) {
    return {
      hasFace: true,
      ready: false,
      issue: 'TOO_HIGH',
      hint: 'Đầu hơi sát mép trên khung hình. Hãy điều chỉnh nhẹ góc camera hoặc ngồi thấp xuống.',
    }
  }

  // Mặt tụt quá thấp -> phần vai/thân trên bị cắt khỏi khung
  if (eyeMidY > 0.54) {
    return {
      hasFace: true,
      ready: false,
      issue: 'TOO_LOW',
      hint: 'Hãy nâng góc camera hoặc ngồi thẳng cao hơn để thấy phần thân trên.',
    }
  }

  // Lệch sang trái/phải khỏi vùng trung tâm
  if (faceCenterX < 0.30 || faceCenterX > 0.70) {
    return {
      hasFace: true,
      ready: false,
      issue: 'OFF_CENTER',
      hint: 'Hãy di chuyển vào chính giữa khung hình định vị.',
    }
  }

  // Đầu đang nghiêng nhiều trước khi hiệu chỉnh nền
  if (rollDeg > 14) {
    return {
      hasFace: true,
      ready: false,
      issue: 'TILTED',
      hint: 'Giữ đầu thẳng tự nhiên trước khi bấm Hiệu chỉnh.',
    }
  }

  return {
    hasFace: true,
    ready: true,
    issue: 'OK',
    hint: 'Tư thế chuẩn! Nhấn "Hiệu chỉnh" và nhìn thẳng tự nhiên 5 giây.',
  }
}
