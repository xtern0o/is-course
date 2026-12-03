import { httpClient } from '../../../shared/api/http-client'
import type { SliceResponse } from '../../../shared/api/slice'
import type { User, UserSummary } from '../model/user'

export async function getCurrentUser() {
  const response = await httpClient.get<User>('/api/users/me')
  return response.data
}

export async function searchUsers(query: string, page = 0, size = 8) {
  const response = await httpClient.get<SliceResponse<UserSummary>>(
    '/api/users',
    {
      params: { query, page, size },
    },
  )
  return response.data
}
