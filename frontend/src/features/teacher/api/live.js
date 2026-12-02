import apiClient from '@shared/api/client.js'

export const fetchLiveSnapshot = async () => {
  const res = await apiClient.get('/teacher/live/snapshot')
  return res.data
}
