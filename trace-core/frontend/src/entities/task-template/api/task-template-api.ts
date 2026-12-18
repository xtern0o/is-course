import { httpClient } from '../../../shared/api/http-client'
import type { SliceResponse } from '../../../shared/api/slice'
import type {
  TaskParameterType,
  TaskTemplate,
  TaskTemplateSummary,
} from '../model/task-template'

export const TASK_TEMPLATE_PAGE_SIZE = 20

export type TaskTemplateScope = 'available' | 'mine'

export interface TaskParameterPayload {
  name: string
  description: string | null
  dataType: TaskParameterType
  defaultValue: string | null
  required: boolean
}

export interface TaskTemplatePayload {
  title: string
  description: string | null
  expectedResult: string | null
  parameters: TaskParameterPayload[]
}

export async function getTaskTemplates(scope: TaskTemplateScope, page = 0) {
  const response = await httpClient.get<SliceResponse<TaskTemplateSummary>>(
    scope === 'mine' ? '/api/task-templates/me' : '/api/task-templates',
    { params: { page, size: TASK_TEMPLATE_PAGE_SIZE } },
  )
  return response.data
}

export async function getTaskTemplate(templateId: string) {
  const response = await httpClient.get<TaskTemplate>(
    `/api/task-templates/${templateId}`,
  )
  return response.data
}

export async function createTaskTemplate(payload: TaskTemplatePayload) {
  const response = await httpClient.post<TaskTemplate>(
    '/api/task-templates',
    payload,
  )
  return response.data
}

export async function updateTaskTemplate(
  templateId: string,
  payload: TaskTemplatePayload,
) {
  const response = await httpClient.put<TaskTemplate>(
    `/api/task-templates/${templateId}`,
    payload,
  )
  return response.data
}

export async function deleteTaskTemplate(templateId: string) {
  await httpClient.delete(`/api/task-templates/${templateId}`)
}
