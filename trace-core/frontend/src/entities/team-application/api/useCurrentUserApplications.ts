import { useQuery } from '@tanstack/react-query'
import { getCurrentUserApplications } from './team-application-api'

export const teamApplicationKeys = {
  all: ['team-applications'] as const,
  currentUser: () => [...teamApplicationKeys.all, 'me'] as const,
}

export function useCurrentUserApplications(enabled = true) {
  return useQuery({
    queryKey: teamApplicationKeys.currentUser(),
    queryFn: () => getCurrentUserApplications(),
    enabled,
  })
}
