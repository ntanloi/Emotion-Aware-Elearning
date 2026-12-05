/**
 * Regex họ và tên: chỉ cho phép chữ cái (có dấu hoặc không dấu)
 * và khoảng trắng đơn giữa các từ, không cho phép trống hoặc khoảng trắng đầu/cuối.
 */
export const FULL_NAME_REGEX = /^\p{L}+(?: \p{L}+)*$/u

export const FULL_NAME_MAX_LENGTH = 100

const INVALID_CHARS_REGEX = /[^\p{L} ]/u

/**
 * Kiểm tra hợp lệ đầy đủ cho họ và tên (dùng khi blur hoặc submit).
 * Trả về chuỗi thông báo lỗi nếu không hợp lệ, ngược lại trả về ''.
 */
export function validateFullName(value) {
  if (typeof value !== 'string' || !value.trim()) {
    return 'Họ và tên không được để trống'
  }

  const normalized = value.normalize('NFC')
  if (normalized.length > FULL_NAME_MAX_LENGTH) {
    return `Họ và tên tối đa ${FULL_NAME_MAX_LENGTH} ký tự`
  }

  if (FULL_NAME_REGEX.test(normalized)) {
    return ''
  }

  if (INVALID_CHARS_REGEX.test(normalized)) {
    return 'Họ và tên chỉ được chứa chữ cái (có dấu hoặc không dấu) và khoảng trắng đơn giữa các từ'
  }

  return 'Họ và tên chỉ được chứa khoảng trắng đơn giữa các từ (không khoảng trắng đầu, cuối hoặc nhiều khoảng trắng liên tiếp)'
}
