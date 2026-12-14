import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import {
  getAssignment,
  getCurrentUserAssignmentProjects,
  getCurrentUserAssignments,
  getTaskAssignments,
  getTeamAssignments,
  type CurrentUserAssignmentFilters,
} from './assignment-api'

export const assignmentKeys = {
  all: ['assignments'] as const,
  team: (teamId: string) => [...assignmentKeys.all, 'team', teamId] as const,
  task: (taskId: string) => [...assignmentKeys.all, 'task', taskId] as const,
  detail: (assignmentId: string) =>
    [...assignmentKeys.all, 'detail', assignmentId] as const,
  currentUser: (filters: CurrentUserAssignmentFilters) =>
    [...assignmentKeys.all, 'current-user', filters] as const,
  currentUserProjects: () =>
    [...assignmentKeys.all, 'current-user-projects'] as const,
}

export function useAssignment(assignmentId: string, enabled = true) {
  return useQuery({
    queryKey: assignmentKeys.detail(assignmentId),
    queryFn: () => getAssignment(assignmentId),
    enabled: enabled && Boolean(assignmentId),
  })
}

export function useCurrentUserAssignments(
  filters: CurrentUserAssignmentFilters,
) {
  const isOverdueFilter = filters.deadline === 'overdue'

  return useInfiniteQuery({
    queryKey: assignmentKeys.currentUser(filters),
    queryFn: ({ pageParam }) => getCurrentUserAssignments(filters, pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage) =>
      lastPage.last ? undefined : lastPage.number + 1,
    ...(isOverdueFilter && {
      staleTime: 0,
      refetchOnWindowFocus: true,
      // Future deadlines are not part of this response, even when the list is empty.
      refetchInterval: 15_000,
    }),
  })
}

export function useCurrentUserAssignmentProjects() {
  return useQuery({
    queryKey: assignmentKeys.currentUserProjects(),
    queryFn: getCurrentUserAssignmentProjects,
    staleTime: 60_000,
  })
}

export function useTaskAssignments(taskId: string, enabled = true) {
  return useQuery({
    queryKey: assignmentKeys.task(taskId),
    queryFn: () => getTaskAssignments(taskId),
    enabled: enabled && Boolean(taskId),
  })
}

export function useTeamAssignments(teamId: string, enabled = true) {
  return useInfiniteQuery({
    queryKey: assignmentKeys.team(teamId),
    queryFn: ({ pageParam }) => getTeamAssignments(teamId, pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage) =>
      lastPage.last ? undefined : lastPage.number + 1,
    enabled: enabled && Boolean(teamId),
  })
}
