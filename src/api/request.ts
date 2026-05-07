import axios from 'axios'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'
import { getClientEnvHeaders } from '@/utils/clientEnv'

const request = axios.create({
  baseURL: '/api',
  timeout: 30000,
})

request.interceptors.request.use((config) => {
  const auth = useAuthStore()
  if (auth.token) {
    config.headers.Authorization = `Bearer ${auth.token}`
  }
  Object.assign(config.headers, getClientEnvHeaders())
  return config
})

request.interceptors.response.use(
  (response) => response.data,
  (err) => {
    const status = err.response?.status
    const detail = err.response?.data?.detail
    const msg =
      (typeof detail === 'string' ? detail : null) ||
      err.message ||
      '请求失败'
    if (status === 401 && !(err.config?.url as string)?.startsWith('/auth/')) {
      const auth = useAuthStore()
      auth.logout()
      window.location.href = '/login'
    } else {
      ElMessage.error(msg)
    }
    return Promise.reject(err)
  },
)

export default request
