import { Workflow } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Button } from '../../../components/ui/Button'
import { useAuth } from '../model/useAuth'
import styles from './ProtectedRoute.module.css'

export function ProtectedRoute() {
  const { status, login } = useAuth()
  const location = useLocation()
  const loginStarted = useRef(false)

  useEffect(() => {
    if (status === 'anonymous' && !loginStarted.current) {
      loginStarted.current = true
      void login(
        `${window.location.origin}${location.pathname}${location.search}`,
      )
    }
  }, [status, login, location.pathname, location.search])

  if (status === 'authenticated') return <Outlet />

  const failed = status === 'error'

  return (
    <main className={styles.page}>
      <div className={styles.status} role={failed ? 'alert' : 'status'}>
        <span className={styles.brandMark} aria-hidden="true">
          <Workflow size={22} strokeWidth={2.2} />
        </span>
        <h1>{failed ? 'Не удалось выполнить вход' : 'Подключаем Trace'}</h1>
        <p>
          {failed
            ? 'Проверьте доступность Keycloak и повторите попытку'
            : 'Проверяем сессию и переходим к авторизации'}
        </p>
        {failed ? (
          <Button variant="primary" onClick={() => window.location.reload()}>
            Повторить
          </Button>
        ) : (
          <span className={styles.spinner} aria-hidden="true" />
        )}
      </div>
    </main>
  )
}
