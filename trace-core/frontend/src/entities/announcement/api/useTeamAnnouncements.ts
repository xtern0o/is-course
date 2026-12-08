import { useInfiniteQuery } from '@tanstack/react-query'
import { getTeamAnnouncements } from './announcement-api'

export const announcementKeys = {
  all: ['announcements'] as const,
  team: (teamId: string) => [...announcementKeys.all, 'team', teamId] as const,
}

export function useTeamAnnouncements(teamId: string, enabled = true) {
  return useInfiniteQuery({
    queryKey: announcementKeys.team(teamId),
    queryFn: ({ pageParam }) => getTeamAnnouncements(teamId, pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage) =>
      lastPage.last ? undefined : lastPage.number + 1,
    enabled: enabled && Boolean(teamId),
  })
}
