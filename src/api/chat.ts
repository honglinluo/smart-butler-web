import request from './request'
import type { ChatHistory } from '@/types'

export const getChatHistory = (page = 1, size = 20, allClients = false): Promise<ChatHistory> =>
  request.get('/chat/history', { params: { page, size, all_clients: allClients } })

export const sendMessage = (data: {
  message: string
  context?: Record<string, unknown>
  agent_name?: string
}): Promise<{ response: string; user_id: string }> => request.post('/chat/send', data)

export const cancelStream = (streamId: string): Promise<{
  cancelled: boolean
  stream_id: string
  message: string
}> => request.post('/chat/cancel', { stream_id: streamId })

export const respondConsent = (data: {
  request_id: string
  decision: 'allow' | 'deny' | 'conversation'
}): Promise<{ resolved: boolean; request_id: string; decision: string }> =>
  request.post('/chat/consent', data)

export const uploadContent = (
  data: { files?: File[]; text?: string; message?: string; agent_name?: string },
  _token?: string,
): Promise<{
  user_id: string
  files: unknown[]
  text_result: unknown
  hermes_response: string | null
  summary: { total_files: number; safe_files: number; blocked_files: number; text_safe: boolean | null }
}> => {
  const fd = new FormData()
  if (data.files) data.files.forEach((f) => fd.append('files', f))
  if (data.text) fd.append('text', data.text)
  if (data.message) fd.append('message', data.message)
  if (data.agent_name) fd.append('agent_name', data.agent_name)
  return request.post('/chat/upload', fd, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
}

export const revectorize = (data: { user_id?: string; date?: string }): Promise<{
  status: string
  message: string
}> => request.post('/chat/admin/revectorize', data)
