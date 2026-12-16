import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import {
  getCurrentUserTeams,
  getManagedTeams,
  getProjectTeams,
  getTeam,
  getTeamMembers,
  TEAM_PAGE_SIZE,
} from './team-api'

const TEAM_PREVIEW_SIZE = 3

export const teamKeys = {
  all: ['teams'] as const,
  currentUser: () => [...teamKeys.all, 'current-user'] as const,
  managed: () => [...teamKeys.all, 'managed'] as const,
  project: (projectId: string) =>
    [...teamKeys.all, 'project', projectId] as const,
  projectPreview: (projectId: string) =>
    [...teamKeys.project(projectId), 'preview'] as const,
  detail: (teamId: string) => [...teamKeys.all, 'detail', teamId] as const,
  members: (teamId: string) => [...teamKeys.detail(teamId), 'members'] as const,
}

export function useCurrentUserTeams(enabled = true) {
  return useInfiniteQuery({
    queryKey: teamKeys.currentUser(),
    queryFn: ({ pageParam }) => getCurrentUserTeams(pageParam, TEAM_PAGE_SIZE),
    initialPageParam: 0,
    getNextPageParam: (lastPage) =>
      lastPage.last ? undefined : lastPage.number + 1,
    enabled,
  })
}

export function useManagedTeams(enabled = true) {
  return useInfiniteQuery({
    queryKey: teamKeys.managed(),
    queryFn: ({ pageParam }) => getManagedTeams(pageParam, TEAM_PAGE_SIZE),
    initialPageParam: 0,
    getNextPageParam: (lastPage) =>
      lastPage.last ? undefined : lastPage.number + 1,
    enabled,
  })
}

export function useProjectTeams(projectId: string, enabled = true) {
  return useInfiniteQuery({
    queryKey: teamKeys.project(projectId),
    queryFn: ({ pageParam }) =>
      getProjectTeams(projectId, pageParam, TEAM_PAGE_SIZE),
    initialPageParam: 0,
    getNextPageParam: (lastPage) =>
      lastPage.last ? undefined : lastPage.number + 1,
    enabled: enabled && Boolean(projectId),
  })
}

export function useProjectTeamPreview(projectId: string, enabled = true) {
  return useQuery({
    queryKey: teamKeys.projectPreview(projectId),
    queryFn: () => getProjectTeams(projectId, 0, TEAM_PREVIEW_SIZE),
    enabled: enabled && Boolean(projectId),
  })
}

export function useTeam(teamId: string, enabled = true) {
  return useQuery({
    queryKey: teamKeys.detail(teamId),
    queryFn: () => getTeam(teamId),
    enabled: enabled && Boolean(teamId),
  })
}

export function useTeamMembers(teamId: string, enabled = true) {
  return useQuery({
    queryKey: teamKeys.members(teamId),
    queryFn: () => getTeamMembers(teamId),
    enabled: enabled && Boolean(teamId),
  })
}
