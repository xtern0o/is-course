import { httpClient } from '../../../shared/api/http-client'
import type { User } from '../model/user'

export async function getCurrentUser() {
  const response = await httpClient.get<User>('/api/users/me')
  return response.data
}
