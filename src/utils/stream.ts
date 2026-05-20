import type { SseEvent } from '@/types'
import { getClientEnvHeaders } from '@/utils/clientEnv'

export interface PlanningData {
  planAgents: string[]
  steps: number
  agentDescriptions: Record<string, string>
  isReplan?: boolean
  iteration?: number
}

export interface ConsentRequestData {
  request_id: string
  tool_name: string
  operation: string
}

export interface StreamCallbacks {
  onPlanning?: (data: PlanningData) => void
  onAgentStart?: (agentName: string) => void
  onAgentDone?: (agentName: string) => void
  onStepStart?: (agentName: string, stepId: string, description: string) => void
  onStepDone?: (agentName: string, stepId: string, success: boolean, result: string) => void
  onToolCall?: (agentName: string, toolName: string, args: string) => void
  onToolResult?: (agentName: string, toolName: string, result: string, elapsedMs?: number) => void
  onToolError?: (agentName: string, toolName: string, error: string) => void
  onToken: (text: string) => void
  onDone?: (turnId: string) => void
  onError?: (msg: string) => void
  onCancelled?: () => void
  onRouterReplan?: (reason: string, iteration: number, newAgents: string[]) => void
  onAgentReplan?: (agentName: string, reason: string, iteration: number) => void
  onConsentRequired?: (data: ConsentRequestData) => void
}

let _activeController: AbortController | null = null
let _activeStreamId: string | null = null

export function getActiveStreamId(): string | null {
  return _activeStreamId
}

export async function streamChat(
  payload: { message: string; context?: Record<string, unknown>; agent_name?: string },
  token: string,
  callbacks: StreamCallbacks,
): Promise<void> {
  _activeController = new AbortController()
  _activeStreamId = null

  let res: Response
  try {
    res = await fetch('/api/chat/stream', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...getClientEnvHeaders(),
      },
      body: JSON.stringify(payload),
      signal: _activeController.signal,
    })
  } catch (e: unknown) {
    if ((e as Error).name === 'AbortError') return
    callbacks.onError?.(String(e))
    return
  } finally {
    _activeController = null
    _activeStreamId = null
  }

  if (!res.ok || !res.body) {
    callbacks.onError?.(`HTTP ${res.status}`)
    return
  }

  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  while (true) {
    let done = false
    let value: Uint8Array | undefined
    try {
      ;({ done, value } = await reader.read())
    } catch {
      break
    }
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
            const raw = JSON.parse(dataStr)
            const evt: SseEvent = { type: eventType as SseEvent['type'], ...raw }
            dispatchEvent(evt, callbacks)
          } catch {}
        }
        eventType = ''
        dataStr = ''
      }
    }
  }
}

function dispatchEvent(evt: SseEvent, cb: StreamCallbacks) {
  switch (evt.type) {
    case 'stream_start':
      if (evt.stream_id) _activeStreamId = evt.stream_id
      break
    case 'planning': {
      const items = evt.pipeline ?? []
      const agentDescriptions: Record<string, string> = {}
      for (const p of items) agentDescriptions[p.agent_name] = p.description
      cb.onPlanning?.({
        planAgents: items.length > 0
          ? items.map((p) => p.agent_name)
          : (evt.plan ?? (evt.agent_name ? [evt.agent_name] : [])),
        steps: evt.steps ?? items.length,
        agentDescriptions,
        isReplan: evt.replan ?? false,
        iteration: evt.iteration,
      })
      break
    }
    case 'agent_start':
      if (evt.agent_name) cb.onAgentStart?.(evt.agent_name)
      break
    case 'agent_done':
      if (evt.agent_name) cb.onAgentDone?.(evt.agent_name)
      break
    case 'step_start':
      if (evt.agent_name && evt.step_id)
        cb.onStepStart?.(evt.agent_name, evt.step_id, evt.description ?? '')
      break
    case 'step_done':
      if (evt.agent_name && evt.step_id)
        cb.onStepDone?.(
          evt.agent_name,
          evt.step_id,
          evt.success ?? true,
          evt.result ?? '',
        )
      break
    case 'tool_call':
      if (evt.agent_name && evt.tool_name)
        cb.onToolCall?.(evt.agent_name, evt.tool_name, evt.args ?? '')
      break
    case 'tool_result':
      if (evt.agent_name && evt.tool_name)
        cb.onToolResult?.(evt.agent_name, evt.tool_name, evt.result ?? '', evt.elapsed_ms)
      break
    case 'tool_error':
      if (evt.agent_name && evt.tool_name)
        cb.onToolError?.(evt.agent_name, evt.tool_name, evt.error ?? '')
      break
    case 'token':
      if (evt.text) cb.onToken(evt.text)
      break
    case 'done':
      cb.onDone?.(evt.turn_id ?? '')
      break
    case 'error':
      cb.onError?.(evt.message ?? '未知错误')
      break
    case 'cancelled':
      cb.onCancelled?.()
      break
    case 'router_replan':
      cb.onRouterReplan?.(
        evt.reason ?? '',
        evt.iteration ?? 1,
        evt.new_agents ?? [],
      )
      break
    case 'agent_replan':
      if (evt.agent_name)
        cb.onAgentReplan?.(evt.agent_name, evt.reason ?? '', evt.iteration ?? 1)
      break
    case 'consent_required':
      if (evt.request_id && evt.tool_name && evt.operation)
        cb.onConsentRequired?.({
          request_id: evt.request_id,
          tool_name: evt.tool_name,
          operation: evt.operation,
        })
      break
  }
}

/** 中断客户端侧 SSE 读取（用于立即中断本地 fetch） */
export function abortStream(): void {
  _activeController?.abort()
  _activeController = null
  _activeStreamId = null
}
