import request from './request'
import type { SchedulerTask, CreateTaskForm } from '@/types'

// ── 任务 CRUD ────────────────────────────────────────────────────────────────

export const listTasks = (status?: string): Promise<{
  user_id: string
  total: number
  tasks: SchedulerTask[]
}> => request.get('/scheduler/tasks', { params: status ? { status } : undefined })

export const createTask = (data: CreateTaskForm): Promise<{
  task_id: string
  next_run_at: string | null
  task: SchedulerTask
}> => request.post('/scheduler/tasks', data)

export const getTask = (taskId: string): Promise<SchedulerTask> =>
  request.get(`/scheduler/tasks/${taskId}`)

export const deleteTask = (taskId: string): Promise<{ task_id: string; status: string }> =>
  request.delete(`/scheduler/tasks/${taskId}`)

export const getTaskLogs = (taskId: string, limit = 20): Promise<{
  task_id: string
  logs: unknown[]
}> => request.get(`/scheduler/tasks/${taskId}/logs`, { params: { limit } })

// ── 通知 ─────────────────────────────────────────────────────────────────────

export const consumeNotifications = (maxCount = 20): Promise<{
  user_id: string
  count: number
  notifications: unknown[]
}> => request.get('/scheduler/notifications', { params: { max_count: maxCount } })

export const peekNotifications = (count = 20): Promise<{
  user_id: string
  count: number
  notifications: unknown[]
}> => request.get('/scheduler/notifications/peek', { params: { count } })
