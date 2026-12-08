import { httpClient } from '../../../shared/api/http-client'
import type { SliceResponse } from '../../../shared/api/slice'
import type {
  Task,
  TaskExecutionMode,
  TaskSummary,
} from '../model/task'

export const TASK_PAGE_SIZE = 20

export interface CreateTaskPayload {
  templateId: string
  title: string
  instructions: string
  deadlineAt: string | null
  executionMode: TaskExecutionMode
}

export async function getProjectTasks(
  projectId: string,
  page = 0,
  size = TASK_PAGE_SIZE,
) {
  const response = await httpClient.get<SliceResponse<TaskSummary>>(
    `/api/tasks/project/${projectId}`,
    {
      params: {
        page,
        size,
      },
    },
  )
  return response.data
}

export async function getTask(taskId: string) {
  const response = await httpClient.get<Task>(`/api/tasks/${taskId}`)
  return response.data
}

export async function createTask(
  projectId: string,
  payload: CreateTaskPayload,
) {
  const response = await httpClient.post<Task>(
    `/api/tasks/project/${projectId}`,
    payload,
  )
  return response.data
}

export async function deleteTask(taskId: string) {
  await httpClient.delete(`/api/tasks/${taskId}`)
}
