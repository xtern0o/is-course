import { useQuery } from '@tanstack/react-query'
import { searchUsers } from './user-api'

export const userSearchKeys = {
  all: ['users', 'search'] as const,
  query: (query: string) => [...userSearchKeys.all, query] as const,
}

export function useUserSearch(query: string, enabled = true) {
  const normalizedQuery = query.trim()

  return useQuery({
    queryKey: userSearchKeys.query(normalizedQuery),
    queryFn: () => searchUsers(normalizedQuery),
    enabled: enabled && normalizedQuery.length >= 2,
  })
}
