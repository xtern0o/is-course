import { useInfiniteQuery } from '@tanstack/react-query'
import { getTeamAssignments } from './assignment-api'

export const assignmentKeys = {
  all: ['assignments'] as const,
  team: (teamId: string) =>
    [...assignmentKeys.all, 'team', teamId] as const,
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
