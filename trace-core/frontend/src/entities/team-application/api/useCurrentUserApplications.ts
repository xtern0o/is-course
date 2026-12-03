import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import type { TeamApplicationStatus } from '../model/team-application'
import {
  getCurrentUserApplications,
  getProjectApplications,
  getTeamApplications,
} from './team-application-api'

const APPLICATION_PAGE_SIZE = 20
const PENDING_COUNT_LIMIT = 100

export const teamApplicationKeys = {
  all: ['team-applications'] as const,
  currentUser: () => [...teamApplicationKeys.all, 'me'] as const,
  teamRoot: (teamId: string) =>
    [...teamApplicationKeys.all, 'team', teamId] as const,
  team: (
    teamId: string,
    status: TeamApplicationStatus | undefined,
    size = APPLICATION_PAGE_SIZE,
  ) =>
    [...teamApplicationKeys.teamRoot(teamId), status ?? 'ALL', size] as const,
  projectRoot: (projectId: string) =>
    [...teamApplicationKeys.all, 'project', projectId] as const,
  project: (
    projectId: string,
    status: TeamApplicationStatus | undefined,
    size = APPLICATION_PAGE_SIZE,
  ) =>
    [
      ...teamApplicationKeys.projectRoot(projectId),
      status ?? 'ALL',
      size,
    ] as const,
}

export function useCurrentUserApplications(enabled = true) {
  return useQuery({
    queryKey: teamApplicationKeys.currentUser(),
    queryFn: () => getCurrentUserApplications(),
    enabled,
  })
}

export function useTeamApplications(
  teamId: string,
  status?: TeamApplicationStatus,
  enabled = true,
) {
  return useInfiniteQuery({
    queryKey: teamApplicationKeys.team(teamId, status),
    queryFn: ({ pageParam }) =>
      getTeamApplications(teamId, status, pageParam, APPLICATION_PAGE_SIZE),
    initialPageParam: 0,
    getNextPageParam: (lastPage) =>
      lastPage.last ? undefined : lastPage.number + 1,
    enabled: enabled && Boolean(teamId),
  })
}

export function useProjectApplications(
  projectId: string,
  status?: TeamApplicationStatus,
  enabled = true,
) {
  return useInfiniteQuery({
    queryKey: teamApplicationKeys.project(projectId, status),
    queryFn: ({ pageParam }) =>
      getProjectApplications(
        projectId,
        status,
        pageParam,
        APPLICATION_PAGE_SIZE,
      ),
    initialPageParam: 0,
    getNextPageParam: (lastPage) =>
      lastPage.last ? undefined : lastPage.number + 1,
    enabled: enabled && Boolean(projectId),
  })
}

export function usePendingTeamApplications(teamId: string, enabled = true) {
  return useQuery({
    queryKey: teamApplicationKeys.team(teamId, 'PENDING', PENDING_COUNT_LIMIT),
    queryFn: () =>
      getTeamApplications(teamId, 'PENDING', 0, PENDING_COUNT_LIMIT),
    enabled: enabled && Boolean(teamId),
  })
}

export function usePendingProjectApplications(
  projectId: string,
  enabled = true,
) {
  return useQuery({
    queryKey: teamApplicationKeys.project(
      projectId,
      'PENDING',
      PENDING_COUNT_LIMIT,
    ),
    queryFn: () =>
      getProjectApplications(projectId, 'PENDING', 0, PENDING_COUNT_LIMIT),
    enabled: enabled && Boolean(projectId),
  })
}

export function formatPendingApplicationCount(
  count: number,
  complete: boolean,
) {
  return complete ? String(count) : `${count}+`
}
