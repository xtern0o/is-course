import { httpClient } from '../../../shared/api/http-client'
import type { SliceResponse } from '../../../shared/api/slice'
import type { UserSummary } from '../../user/model/user'
import type { Team, TeamSummary } from '../model/team'

export const TEAM_PAGE_SIZE = 20

export async function getProjectTeams(
  projectId: string,
  page = 0,
  size = TEAM_PAGE_SIZE,
) {
  const response = await httpClient.get<SliceResponse<TeamSummary>>(
    `/api/teams/project/${projectId}`,
    {
      params: {
        page,
        size,
      },
    },
  )
  return response.data
}

export async function getTeam(teamId: string) {
  const response = await httpClient.get<Team>(`/api/teams/${teamId}`)
  return response.data
}

export async function getTeamMembers(teamId: string) {
  const response = await httpClient.get<UserSummary[]>(
    `/api/teams/${teamId}/members`,
  )
  return response.data
}
