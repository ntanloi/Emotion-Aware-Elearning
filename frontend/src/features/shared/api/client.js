import axios from 'axios'
import {
  redirectToLoginWithReason,
  resolveSessionRedirectReason,
} from '@auth/utils/sessionUtils.js'

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api',
})

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      const reason = resolveSessionRedirectReason(error.response?.data?.error)
      redirectToLoginWithReason(reason)
    }
    return Promise.reject(error)
  }
)

export default apiClient
