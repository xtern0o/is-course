import { ArrowLeft, ShieldX } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useCurrentUser } from '../../../entities/user/api/useCurrentUser'
import { hasAnyRole, type UserRole } from '../../../entities/user/model/user'
import styles from './RoleRoute.module.css'

interface RoleRouteProps {
  allowedRoles: readonly UserRole[]
  children: ReactNode
}

export function RoleRoute({ allowedRoles, children }: RoleRouteProps) {
  const { data: currentUser } = useCurrentUser()

  if (!currentUser) return null
  if (hasAnyRole(currentUser.role, allowedRoles)) return children

  return (
    <section className={styles.page}>
      <span className={styles.icon} aria-hidden="true">
        <ShieldX size={22} strokeWidth={1.9} />
      </span>
      <h1>Раздел недоступен</h1>
      <p>Для вашей роли здесь пока нет доступных действий</p>
      <Link className={styles.backLink} to="/">
        <ArrowLeft size={15} aria-hidden="true" />
        Вернуться на главную
      </Link>
    </section>
  )
}
