import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { getTaskAssignments, getTeamAssignments } from './assignment-api'

export const assignmentKeys = {
  all: ['assignments'] as const,
  team: (teamId: string) => [...assignmentKeys.all, 'team', teamId] as const,
  task: (taskId: string) => [...assignmentKeys.all, 'task', taskId] as const,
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
