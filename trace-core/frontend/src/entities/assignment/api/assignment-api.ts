import { httpClient } from '../../../shared/api/http-client'
import type { SliceResponse } from '../../../shared/api/slice'
import type { Assignment } from '../model/assignment'

export const ASSIGNMENT_PAGE_SIZE = 20

export interface UpsertAssignmentParameterValuePayload {
  parameterId: string
  value: string
}

export interface UpsertAssignmentPayload {
  parameterValues: UpsertAssignmentParameterValuePayload[]
}

export async function getTeamAssignments(teamId: string, page: number) {
  const response = await httpClient.get<SliceResponse<Assignment>>(
    `/api/assignments/team/${teamId}`,
    {
      params: {
        page,
        size: ASSIGNMENT_PAGE_SIZE,
        sort: 'assignedAt,desc',
      },
    },
  )

  return response.data
}

export async function getTaskAssignments(taskId: string) {
  const response = await httpClient.get<SliceResponse<Assignment>>(
    `/api/assignments/task/${taskId}`,
    {
      params: {
        page: 0,
        size: 100,
        sort: 'assignedAt,desc',
      },
    },
  )

  return response.data
}

export async function upsertAssignment(
  teamId: string,
  taskId: string,
  payload: UpsertAssignmentPayload,
) {
  const response = await httpClient.put<Assignment>(
    `/api/assignments/team/${teamId}/task/${taskId}`,
    payload,
  )
  return response.data
}
