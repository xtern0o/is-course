import { cn } from '../../../shared/lib/cn'
import {
  getTeamApplicationStatusLabel,
  type TeamApplicationStatus,
} from '../model/team-application'
import styles from './TeamApplicationStatusBadge.module.css'

export function TeamApplicationStatusBadge({
  status,
}: {
  status: TeamApplicationStatus
}) {
  return (
    <span className={cn(styles.badge, styles[status.toLowerCase()])}>
      {getTeamApplicationStatusLabel(status)}
    </span>
  )
}
