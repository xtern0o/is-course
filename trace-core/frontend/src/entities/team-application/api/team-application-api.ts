import { httpClient } from '../../../shared/api/http-client'
import type { SliceResponse } from '../../../shared/api/slice'
import type { TeamApplication } from '../model/team-application'

export async function getCurrentUserApplications(page = 0, size = 100) {
  const response = await httpClient.get<SliceResponse<TeamApplication>>(
    '/api/team-applications/me',
    {
      params: { page, size, sort: 'createdAt,desc' },
    },
  )
  return response.data
}

export async function createTeamApplication(
  teamId: string,
  message: string | null,
) {
  const response = await httpClient.post<TeamApplication>(
    `/api/team-applications/team/${teamId}`,
    { message },
  )
  return response.data
}
