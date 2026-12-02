import { httpClient } from '../../../shared/api/http-client'
import type { SliceResponse } from '../../../shared/api/slice'
import type { Assignment } from '../model/assignment'

export const ASSIGNMENT_PAGE_SIZE = 20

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
