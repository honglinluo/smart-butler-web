import request from './request'
import type { ModelInfo, CreateModelForm } from '@/types'

export const listModels = (): Promise<ModelInfo[]> => request.get('/models/list')

export const createModel = (data: CreateModelForm): Promise<{ message: string }> =>
  request.post('/models/create', data)

export const changeModel = (modelId: number): Promise<{ message: string }> =>
  request.post('/models/change', { model_id: modelId })
