import { useQuery } from '@tanstack/react-query'
import { getCurrentUser } from './user-api'

export const userKeys = {
  all: ['users'] as const,
  current: () => [...userKeys.all, 'me'] as const,
}

export function useCurrentUser() {
  return useQuery({
    queryKey: userKeys.current(),
    queryFn: getCurrentUser,
    staleTime: 5 * 60_000,
  })
}
