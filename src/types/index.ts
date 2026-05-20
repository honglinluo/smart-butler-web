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
  pipeline?: PipelineState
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
  state: number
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

// ─── 危险操作配置 ──────────────────────────────────────────────
export interface DangerousOpStatus {
  op_type: string
  label: string
  is_enabled: boolean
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

// ─── Pipeline 进度 ───────────────────────────────────────────
export type PipelineItemStatus = 'running' | 'done' | 'error'

export interface PipelineToolEvent {
  toolName: string
  args: string
  result?: string
  error?: string
  elapsedMs?: number
  status: PipelineItemStatus
}

export interface PipelineStep {
  id: string
  description: string
  status: PipelineItemStatus
  result?: string
}

export interface PipelineAgent {
  name: string
  taskDescription?: string   // 路由分配给该 Agent 的任务描述（agent 级别）
  status: PipelineItemStatus
  steps: PipelineStep[]
  tools: PipelineToolEvent[]
  replanCount?: number       // agent 内部重规划次数
}

export interface PipelineState {
  planAgents: string[]
  agentDescriptions: Record<string, string>   // agent_name → 任务描述
  agents: PipelineAgent[]
  expanded: boolean
  done: boolean
  cancelled: boolean
  routerIteration: number    // 当前路由循环轮次（>1 表示已重规划）
  routerReplanReason?: string
}

// ─── SSE 事件 ────────────────────────────────────────────────
export type SseEventType =
  | 'stream_start'
  | 'planning'
  | 'agent_start'
  | 'agent_done'
  | 'step_start'
  | 'step_done'
  | 'tool_call'
  | 'tool_result'
  | 'tool_error'
  | 'token'
  | 'done'
  | 'error'
  | 'cancelled'
  | 'router_replan'
  | 'agent_replan'
  | 'consent_required'

export interface SsePipelineStep {
  step: number
  agent_name: string
  description: string
}

export interface SseEvent {
  type: SseEventType
  // stream_start
  stream_id?: string
  // token
  text?: string
  // planning
  plan?: string[]
  steps?: number
  pipeline?: SsePipelineStep[]  // 每步 agent + 任务描述
  replan?: boolean              // 是否为重规划的 planning 事件
  iteration?: number
  // agent events
  agent_name?: string
  // step events
  step_id?: string
  description?: string
  success?: boolean
  result?: string
  // tool events
  tool_name?: string
  args?: string
  elapsed_ms?: number
  error?: string
  // done
  turn_id?: string
  // error / cancelled / replan
  message?: string
  reason?: string
  new_agents?: string[]
  // routing (legacy)
  intent?: string
  mode?: string
  agent?: string
  // consent_required
  request_id?: string
  operation?: string
  consent_options?: string[]
}
