import request from './request'
import type { ToolInfo, CreateToolForm } from '@/types'

export const listTools = (params?: {
  source?: string
  exec_location?: string
}): Promise<ToolInfo[]> => request.get('/tools', { params })

export const createTool = (data: CreateToolForm): Promise<{
  tool_id: string
  name: string
  description: string
  source: string
  visibility: string
  exec_location: string
  dangerous_ops: string[]
  message: string
}> => request.post('/tools', data)

export const updateTool = (
  toolId: string,
  data: { description?: string; visibility?: string; exec_location?: string },
): Promise<{ message: string }> => request.put(`/tools/${toolId}`, data)

export const deleteTool = (toolId: string): Promise<{ message: string }> =>
  request.delete(`/tools/${toolId}`)
