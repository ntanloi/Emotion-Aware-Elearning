/**
 * Chuẩn hóa severity của vấn đề kiểm duyệt về 3 nhóm hiển thị chính: ERROR | WARNING | INFO.
 */
export function normalizeIssueSeverity(severity) {
  const upper = String(severity || '').toUpperCase().trim()
  if (upper === 'BLOCKER' || upper === 'ERROR') return 'ERROR'
  if (upper === 'WARNING') return 'WARNING'
  return 'INFO'
}

/**
 * Tổng hợp số lượng issue cho các tab bộ lọc trên AiReportPanel.
 */
export function getModerationIssueCounts(issues = [], moderationData = null, aiReport = null) {
  const computedErrorCount = issues.filter((i) => normalizeIssueSeverity(i.severity) === 'ERROR').length
  const computedWarningCount = issues.filter((i) => normalizeIssueSeverity(i.severity) === 'WARNING').length
  const computedInfoCount = issues.filter((i) => normalizeIssueSeverity(i.severity) === 'INFO').length
  const computedNeedFixCount = issues.filter(
    (i) => String(i.decision?.decision || '').toUpperCase() === 'NEED_FIX'
  ).length

  const hasServerErrorBreakdown =
    moderationData?.blockerCount != null || moderationData?.errorCount != null

  const errorCount = hasServerErrorBreakdown
    ? (moderationData?.blockerCount ?? 0) + (moderationData?.errorCount ?? 0)
    : (aiReport?.errorCount ?? computedErrorCount)

  const warningCount = moderationData?.warningCount ?? aiReport?.warningCount ?? computedWarningCount
  const infoCount = moderationData?.infoCount ?? aiReport?.infoCount ?? computedInfoCount
  const needFixCount = moderationData?.needFixCount ?? computedNeedFixCount

  return { errorCount, warningCount, infoCount, needFixCount }
}

/**
 * Lọc danh sách vấn đề kiểm duyệt theo tab đang chọn (ALL | ERROR | WARNING | INFO | NEED_FIX).
 */
export function filterModerationIssues(issues = [], filterTab = 'ALL') {
  if (filterTab === 'ERROR') {
    return issues.filter((issue) => normalizeIssueSeverity(issue.severity) === 'ERROR')
  }
  if (filterTab === 'WARNING') {
    return issues.filter((issue) => normalizeIssueSeverity(issue.severity) === 'WARNING')
  }
  if (filterTab === 'INFO') {
    return issues.filter((issue) => normalizeIssueSeverity(issue.severity) === 'INFO')
  }
  if (filterTab === 'NEED_FIX') {
    return issues.filter(
      (issue) => String(issue.decision?.decision || '').toUpperCase() === 'NEED_FIX'
    )
  }
  return issues
}
