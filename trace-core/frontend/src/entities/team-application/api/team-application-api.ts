import { httpClient } from '../../../shared/api/http-client'
import type { SliceResponse } from '../../../shared/api/slice'
import type {
  TeamApplication,
  TeamApplicationStatus,
} from '../model/team-application'

export async function getCurrentUserApplications(page = 0, size = 100) {
  const response = await httpClient.get<SliceResponse<TeamApplication>>(
    '/api/team-applications/me',
    {
      params: { page, size, sort: 'createdAt,desc' },
    },
  )
  return response.data
}

export async function getTeamApplications(
  teamId: string,
  status: TeamApplicationStatus | undefined,
  page = 0,
  size = 20,
) {
  const response = await httpClient.get<SliceResponse<TeamApplication>>(
    `/api/team-applications/team/${teamId}`,
    {
      params: { page, size, status },
    },
  )
  return response.data
}

export async function getProjectApplications(
  projectId: string,
  status: TeamApplicationStatus | undefined,
  page = 0,
  size = 20,
) {
  const response = await httpClient.get<SliceResponse<TeamApplication>>(
    `/api/team-applications/project/${projectId}`,
    {
      params: { page, size, status },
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

export async function withdrawTeamApplication(applicationId: string) {
  await httpClient.delete('/api/team-applications/' + applicationId)
}

export async function acceptTeamApplication(applicationId: string) {
  const response = await httpClient.patch<TeamApplication>(
    `/api/team-applications/${applicationId}/accept`,
  )
  return response.data
}

export async function rejectTeamApplication(
  applicationId: string,
  reviewComment: string | null,
) {
  const response = await httpClient.patch<TeamApplication>(
    `/api/team-applications/${applicationId}/reject`,
    { reviewComment },
  )
  return response.data
}
