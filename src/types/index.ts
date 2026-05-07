// ─── 用户与认证 ───────────────────────────────────────────────
export interface LoginForm {
  username: string
  password: string
}

export interface UserInfo {
  user_id: string
  username: string
  token?: string
}

// ─── 聊天 ────────────────────────────────────────────────────
export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
  timestamp?: string
  turn_id?: string
}

export interface ChatTurn {
  turn_id: string
  user_input: string
  assistant_response: string
  timestamp: string
  client_type?: string
}

export interface ChatHistory {
  user_id: string
  page: number
  size: number
  total: number
  all_clients: boolean
  history: ChatTurn[]
}

// ─── 模型 ────────────────────────────────────────────────────
export interface ModelInfo {
  id: number
  url: string
  model_name: string
  model_type: 'text' | 'image' | 'multimodal'
  state: number          // 1 = 当前激活, 0 = 未激活
  created_at?: string
  is_system_default: boolean
}

export interface CreateModelForm {
  url: string
  api_key: string
  model_name: string
  model_type: 'text' | 'image' | 'multimodal'
}

// ─── Agent ──────────────────────────────────────────────────
export interface AgentInfo {
  name: string
  role: string
  background?: string
  tools?: string[]
  is_public?: boolean
  source?: 'code' | 'db'
  user_id?: string
  avg_score?: number
  rating_count?: number
}

// ─── 工具 ────────────────────────────────────────────────────
export interface ToolInfo {
  tool_id: string
  name: string
  description: string
  source: string
  visibility: 'private' | 'public'
  exec_location: 'server' | 'client'
  owner_user_id?: string
  owner_agent?: string
  dangerous_ops: string[]
  parameters_schema: Record<string, unknown>
}

export interface CreateToolForm {
  name: string
  description: string
  input_type: 'code' | 'doc'
  code_source?: string
  doc?: string
  visibility: 'private' | 'public'
  exec_location: 'server' | 'client'
  dangerous_ops: string[]
  parameters_schema: Record<string, unknown>
}

// ─── 调度任务 ────────────────────────────────────────────────
export type TaskType = 'once' | 'daily' | 'weekly' | 'monthly' | 'workday' | 'weekend' | 'cron'
export type ActionType = 'reminder' | 'agent'
export type TaskStatus = 'active' | 'paused' | 'done' | 'cancelled' | 'failed'

export interface SchedulerTask {
  task_id: string
  user_id: string
  name: string
  task_type: TaskType
  action_type: ActionType
  status: TaskStatus
  cron_expr?: string
  hour: number
  minute: number
  weekday?: number
  day_of_month?: number
  run_at?: string
  reminder_text?: string
  agent_name?: string
  agent_prompt?: string
  notify_on_done: boolean
  run_count: number
  last_run_at?: string
  next_run_at?: string
  created_at?: string
}

export interface CreateTaskForm {
  name: string
  task_type: TaskType
  action_type: ActionType
  cron_expr?: string
  hour: number
  minute: number
  weekday?: number
  day_of_month?: number
  run_at?: string
  reminder_text?: string
  agent_name?: string
  agent_prompt?: string
  notify_on_done: boolean
}

// ─── SSE 事件 ────────────────────────────────────────────────
export type SseEventType = 'routing' | 'token' | 'done' | 'error'

export interface SseEvent {
  type: SseEventType
  text?: string
  intent?: string
  mode?: string
  agent?: string
  turn_id?: string
  message?: string
}
