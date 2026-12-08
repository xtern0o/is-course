import { Workflow } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Button } from '../../../components/ui/Button'
import { useCurrentUser } from '../../../entities/user/api/useCurrentUser'
import { useAuth } from '../model/useAuth'
import styles from './ProtectedRoute.module.css'

export function ProtectedRoute() {
  const { status, login, logout } = useAuth()
  const location = useLocation()
  const loginStarted = useRef(false)
  const currentUser = useCurrentUser(status === 'authenticated')

  useEffect(() => {
    if (status === 'anonymous' && !loginStarted.current) {
      loginStarted.current = true
      void login(
        `${window.location.origin}${location.pathname}${location.search}`,
      )
    }
  }, [status, login, location.pathname, location.search])

  if (status === 'authenticated' && currentUser.data) return <Outlet />

  const profileFailed =
    status === 'authenticated' && currentUser.isError && !currentUser.data
  const failed = status === 'error' || profileFailed
  const loadingProfile = status === 'authenticated' && currentUser.isPending

  return (
    <main className={styles.page}>
      <div className={styles.status} role={failed ? 'alert' : 'status'}>
        <span className={styles.brandMark} aria-hidden="true">
          <Workflow size={22} strokeWidth={2.2} />
        </span>
        <h1>
          {failed
            ? profileFailed
              ? 'Не удалось загрузить профиль'
              : 'Не удалось выполнить вход'
            : 'Подключаем Trace'}
        </h1>
        <p>
          {failed
            ? profileFailed
              ? 'Проверьте доступность backend и повторите запрос'
              : 'Проверьте доступность Keycloak и повторите попытку'
            : loadingProfile
              ? 'Загружаем профиль и рабочее пространство'
              : 'Проверяем сессию и переходим к авторизации'}
        </p>
        {failed ? (
          <div className={styles.actions}>
            <Button
              variant="primary"
              onClick={() =>
                profileFailed
                  ? void currentUser.refetch()
                  : window.location.reload()
              }
            >
              Повторить
            </Button>
            {profileFailed && (
              <Button variant="ghost" onClick={() => void logout()}>
                Выйти
              </Button>
            )}
          </div>
        ) : (
          <span className={styles.spinner} aria-hidden="true" />
        )}
      </div>
    </main>
  )
}
