import request from './request'
import type { ChatHistory } from '@/types'

export const getChatHistory = (page = 1, size = 20, allClients = false): Promise<ChatHistory> =>
  request.get('/chat/history', { params: { page, size, all_clients: allClients } })

export const sendMessage = (data: {
  message: string
  context?: Record<string, unknown>
  agent_name?: string
}): Promise<{ response: string; user_id: string }> => request.post('/chat/send', data)

/** 通过 fetch + ReadableStream 实现 SSE POST 流式对话（不走 axios） */
export function streamChat(
  payload: { message: string; context?: Record<string, unknown>; agent_name?: string },
  token: string,
  callbacks: {
    onRouting?: (data: import('@/types').SseEvent) => void
    onToken: (text: string) => void
    onDone?: (turnId: string) => void
    onError?: (msg: string) => void
  },
): Promise<void> {
  return import('@/utils/stream').then(({ streamChat: sc }) =>
    sc(payload, token, callbacks),
  )
}

export const uploadContent = (
  data: { files?: File[]; text?: string; message?: string; agent_name?: string },
  token: string,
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
