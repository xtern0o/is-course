import type { ReactNode } from 'react'
import {
  getUserInitials,
  getUserRoleLabel,
  type UserSummary,
} from '../model/user'
import styles from './UserSummaryRow.module.css'

export function UserSummaryRow({
  user,
  actions,
}: {
  user: UserSummary
  actions?: ReactNode
}) {
  return (
    <article className={styles.row}>
      <span className={styles.avatar} aria-hidden="true">
        {getUserInitials(user)}
      </span>
      <span className={styles.identity}>
        <strong>{user.displayName}</strong>
        <span>@{user.username}</span>
      </span>
      <span className={styles.role}>{getUserRoleLabel(user.role)}</span>
      {actions && <span className={styles.actions}>{actions}</span>}
    </article>
  )
}
