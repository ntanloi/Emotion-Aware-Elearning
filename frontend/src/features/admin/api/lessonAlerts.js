import client from '@shared/api/client.js'

export const getAdminLessonAlerts = async (status = null) => {
  const { data } = await client.get('/admin/lesson-alerts', {
    params: status && status !== 'ALL' ? { status } : {},
  })
  return data
}

export const getAdminLessonAlertStats = async () => {
  const { data } = await client.get('/admin/lesson-alerts/stats')
  return data
}

export const getAdminLessonAlertDetail = async (ticketId) => {
  const { data } = await client.get(`/admin/lesson-alerts/${ticketId}`)
  return data
}

export const getAdminLessonAlertTimeline = async (ticketId) => {
  const { data } = await client.get(`/admin/lesson-alerts/${ticketId}/timeline`)
  return data
}

export const verifyAdminLessonTicket = async (ticketId, payload) => {
  const { data } = await client.post(`/admin/lesson-alerts/${ticketId}/verify`, payload)
  return data
}

export const decideAdminLessonFix = async (ticketId, payload) => {
  const { data } = await client.post(`/admin/lesson-alerts/${ticketId}/decide-fix`, payload)
  return data
}

export const resolveAdminLessonAppeal = async (ticketId, payload) => {
  const { data } = await client.post(`/admin/lesson-alerts/${ticketId}/resolve-appeal`, payload)
  return data
}

export const remeasureAdminLessonTicket = async (ticketId) => {
  const { data } = await client.post(`/admin/lesson-alerts/${ticketId}/remeasure`)
  return data
}

export const runAdminLessonAlertDailyJob = async () => {
  const { data } = await client.post('/admin/lesson-alerts/run-daily-job')
  return data
}

export const getAdminQualityFund = async () => {
  const { data } = await client.get('/admin/finance/quality-fund')
  return data
}
