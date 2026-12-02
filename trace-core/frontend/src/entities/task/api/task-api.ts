import { httpClient } from '../../../shared/api/http-client'
import type { SliceResponse } from '../../../shared/api/slice'
import type { TaskSummary } from '../model/task'

const PROJECT_TASK_PAGE_SIZE = 50

export async function getProjectTasks(projectId: string) {
  const response = await httpClient.get<SliceResponse<TaskSummary>>(
    `/api/tasks/project/${projectId}`,
    {
      params: {
        page: 0,
        size: PROJECT_TASK_PAGE_SIZE,
      },
    },
  )
  return response.data
}
