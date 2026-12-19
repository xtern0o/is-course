import { httpClient } from '../../../shared/api/http-client'
import type { SliceResponse } from '../../../shared/api/slice'
import type { UserSummary } from '../../user/model/user'
import type {
  Team,
  TeamMember,
  TeamMemberRole,
  TeamSummary,
} from '../model/team'

export const TEAM_PAGE_SIZE = 20

export interface UpsertTeamPayload {
  name: string
  description: string | null
}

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

export async function getCurrentUserTeams(page = 0, size = TEAM_PAGE_SIZE) {
  const response = await httpClient.get<SliceResponse<TeamSummary>>(
    '/api/teams/me',
    { params: { page, size } },
  )
  return response.data
}

export async function getManagedTeams(page = 0, size = TEAM_PAGE_SIZE) {
  const response = await httpClient.get<SliceResponse<TeamSummary>>(
    '/api/teams/me/managed',
    { params: { page, size } },
  )
  return response.data
}

export async function getTeam(teamId: string) {
  const response = await httpClient.get<Team>(`/api/teams/${teamId}`)
  return response.data
}

export async function getTeamMembers(teamId: string) {
  const response = await httpClient.get<TeamMember[]>(
    `/api/teams/${teamId}/members`,
  )
  return response.data
}

export async function createTeam(
  projectId: string,
  payload: UpsertTeamPayload,
) {
  const response = await httpClient.post<Team>(
    `/api/teams/project/${projectId}`,
    payload,
  )
  return response.data
}

export async function updateTeam(teamId: string, payload: UpsertTeamPayload) {
  const response = await httpClient.put<Team>(`/api/teams/${teamId}`, payload)
  return response.data
}

export async function deleteTeam(teamId: string) {
  await httpClient.delete(`/api/teams/${teamId}`)
}

export async function setTeamRecruitment(teamId: string, open: boolean) {
  const response = await httpClient.patch<Team>(
    `/api/teams/${teamId}/recruitment`,
    undefined,
    { params: { open } },
  )
  return response.data
}

export async function addTeamMember(teamId: string, userId: string) {
  const response = await httpClient.post<UserSummary>(
    `/api/teams/${teamId}/members/${userId}`,
  )
  return response.data
}

export async function kickTeamMember(
  teamId: string,
  userId: string,
  reason: string,
) {
  await httpClient.post(
    '/api/teams/' + teamId + '/members/' + userId + '/kick',
    { reason },
  )
}

export async function leaveTeam(teamId: string) {
  await httpClient.delete('/api/teams/' + teamId + '/members/me')
}

export async function setTeamMemberRole(
  teamId: string,
  userId: string,
  role: TeamMemberRole,
) {
  const response = await httpClient.patch<TeamMember>(
    `/api/teams/${teamId}/members/${userId}/role`,
    undefined,
    { params: { role } },
  )
  return response.data
}
export async function moveTeamMember(
  sourceTeamId: string,
  targetTeamId: string,
  userId: string,
) {
  const response = await httpClient.patch<UserSummary>(
    `/api/teams/${sourceTeamId}/members/${userId}/move/${targetTeamId}`,
  )
  return response.data
}
