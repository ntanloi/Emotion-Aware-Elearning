import client from '@shared/api/client.js'

export const getTeacherLessonTickets = async () => {
  const { data } = await client.get('/teacher/alerts/tickets')
  return data
}

export const getTeacherPenaltyTerms = async () => {
  const { data } = await client.get('/teacher/alerts/penalty-terms')
  return data
}

export const acceptTeacherPenaltyTerms = async () => {
  const { data } = await client.post('/teacher/alerts/penalty-terms/accept')
  return data
}

export const submitTeacherTicketFix = async (ticketId, payload) => {
  const { data } = await client.post(`/teacher/alerts/tickets/${ticketId}/submit-fix`, payload)
  return data
}

export const appealTeacherTicket = async (ticketId, payload) => {
  const { data } = await client.post(`/teacher/alerts/tickets/${ticketId}/appeal`, payload)
  return data
}

export const remeasureTeacherTicket = async (ticketId) => {
  const { data } = await client.post(`/teacher/alerts/tickets/${ticketId}/remeasure`)
  return data
}
