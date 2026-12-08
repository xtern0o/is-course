import { createContext } from 'react'

export type AuthStatus =
  'initializing' | 'authenticated' | 'anonymous' | 'redirecting' | 'error'

export interface AuthContextValue {
  status: AuthStatus
  login: (redirectUri?: string) => Promise<void>
  logout: () => Promise<void>
  refreshSession: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)
