import type { SseEvent } from '@/types'
import { getClientEnvHeaders } from '@/utils/clientEnv'

/**
 * 通过 fetch + ReadableStream 实现 SSE POST 流式对话
 */
export async function streamChat(
  payload: { message: string; context?: Record<string, unknown>; agent_name?: string },
  token: string,
  callbacks: {
    onRouting?: (data: SseEvent) => void
    onToken: (text: string) => void
    onDone?: (turnId: string) => void
    onError?: (msg: string) => void
  },
): Promise<void> {
  const res = await fetch('/api/chat/stream', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...getClientEnvHeaders(),
    },
    body: JSON.stringify(payload),
  })

  if (!res.ok || !res.body) {
    callbacks.onError?.(`HTTP ${res.status}`)
    return
  }

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })

    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''

    let eventType = ''
    let dataStr = ''

    for (const line of lines) {
      if (line.startsWith('event:')) {
        eventType = line.slice(6).trim()
      } else if (line.startsWith('data:')) {
        dataStr = line.slice(5).trim()
      } else if (line === '') {
        if (eventType && dataStr) {
          try {
            const parsed: SseEvent = { type: eventType as SseEvent['type'], ...JSON.parse(dataStr) }
            if (parsed.type === 'routing') callbacks.onRouting?.(parsed)
            else if (parsed.type === 'token' && parsed.text) callbacks.onToken(parsed.text)
            else if (parsed.type === 'done') callbacks.onDone?.(parsed.turn_id ?? '')
            else if (parsed.type === 'error') callbacks.onError?.(parsed.message ?? '未知错误')
          } catch {}
        }
        eventType = ''
        dataStr = ''
      }
    }
  }
}
