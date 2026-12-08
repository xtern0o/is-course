import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { PropsWithChildren } from 'react'
import { userKeys } from '../../../entities/user/api/useCurrentUser'
import {
  getAccessToken,
  initializeKeycloak,
  login as keycloakLogin,
  logout as keycloakLogout,
} from '../../../shared/auth/keycloak'
import { showError } from '../../../shared/errors/error-store'
import { AuthContext } from './auth-context'
import type { AuthStatus } from './auth-context'

export function AuthProvider({ children }: PropsWithChildren) {
  const [status, setStatus] = useState<AuthStatus>('initializing')
  const queryClient = useQueryClient()

  useEffect(() => {
    let active = true

    void initializeKeycloak()
      .then((authenticated) => {
        if (active) {
          setStatus(authenticated ? 'authenticated' : 'anonymous')
        }
      })
      .catch(() => {
        showError({
          title: 'Не удалось проверить сессию',
          description:
            'Сервис авторизации не ответил. Обновите страницу через несколько секунд',
        })

        if (active) setStatus('error')
      })

    return () => {
      active = false
    }
  }, [])

  const login = useCallback(async (redirectUri = window.location.href) => {
    setStatus('redirecting')

    try {
      await keycloakLogin({ redirectUri })
    } catch {
      setStatus('error')
      showError({
        title: 'Не удалось войти',
        description: 'Keycloak не начал авторизацию. Попробуйте ещё раз',
      })
    }
  }, [])

  const logout = useCallback(async () => {
    setStatus('redirecting')

    try {
      queryClient.removeQueries({ queryKey: userKeys.all })
      await keycloakLogout({ redirectUri: window.location.origin })
    } catch {
      setStatus('authenticated')
      showError({
        title: 'Не удалось выйти',
        description: 'Сессия пока осталась активной. Попробуйте ещё раз',
      })
    }
  }, [queryClient])

  const refreshSession = useCallback(async () => {
    try {
      const token = await getAccessToken(true)
      if (!token) {
        await keycloakLogin({ redirectUri: window.location.href })
        return
      }

      await queryClient.invalidateQueries({ queryKey: userKeys.current() })
    } catch {
      showError({
        title: 'Не удалось обновить профиль',
        description: 'Повторите попытку через несколько секунд',
      })
    }
  }, [queryClient])

  const value = useMemo(
    () => ({ status, login, logout, refreshSession }),
    [status, login, logout, refreshSession],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
