import request from './request'
import type { AgentInfo } from '@/types'

export const listAgents = (): Promise<{ agents: AgentInfo[]; total: number }> =>
  request.get('/agents')

export const createAgent = (data: {
  name: string
  role: string
  background?: string
  tools?: string[]
  is_public?: boolean
}): Promise<{ message: string; name: string }> => request.post('/agents', data)

export const updateAgent = (
  name: string,
  data: { role?: string; background?: string; tools?: string[]; is_public?: boolean },
): Promise<{ message: string }> => request.put(`/agents/${name}`, data)

export const deleteAgent = (name: string): Promise<{ message: string }> =>
  request.delete(`/agents/${name}`)

export const rateAgent = (
  name: string,
  data: { score: number; comment?: string },
): Promise<{ message: string }> => request.post(`/agents/${name}/rate`, data)

export const getNotifications = (): Promise<{ notifications: unknown[] }> =>
  request.get('/agents/notifications/my')
