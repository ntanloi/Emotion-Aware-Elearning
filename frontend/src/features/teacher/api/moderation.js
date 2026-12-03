import apiClient from '@shared/api/client.js'

/**
 * Giảng viên gửi yêu cầu thẩm định lại hoạt động bài học (hoặc kiểm tra riêng 1 ruleId)
 * @param {string} itemId
 * @param {string} [ruleId]
 */
export async function auditContentItem(itemId, ruleId) {
  const params = ruleId ? { ruleId } : {}
  const res = await apiClient.post(`/teacher/content-items/${itemId}/audit`, null, { params })
  return res.data
}

/**
 * Lấy danh sách các lỗi NEED_FIX kèm vị trí neo cụ thể (contentItemId, anchorType, anchorId, sectionCode)
 * của khóa học bị từ chối để giảng viên đi thẳng tới đúng bài học / từ vựng / câu hỏi / đoạn văn.
 * @param {string} courseId
 */
export async function getCourseRejectionIssues(courseId) {
  const res = await apiClient.get(`/teacher/courses/${courseId}/rejection-issues`)
  return Array.isArray(res.data) ? res.data : []
}
