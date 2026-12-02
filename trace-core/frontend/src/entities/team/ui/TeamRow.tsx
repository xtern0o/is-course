import { ChevronRight, UsersRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import { cn } from '../../../shared/lib/cn'
import type { TeamSummary } from '../model/team'
import styles from './TeamRow.module.css'
import { TeamRecruitmentBadge } from './TeamRecruitmentBadge'

export function TeamRow({
  team,
  to,
  compact = false,
}: {
  team: TeamSummary
  to: string
  compact?: boolean
}) {
  return (
    <Link className={cn(styles.row, compact && styles.compact)} to={to}>
      <span className={styles.icon} aria-hidden="true">
        <UsersRound size={17} />
      </span>
      <span className={styles.main}>
        <strong>{team.name}</strong>
        <span>{team.description || 'Описание команды не добавлено'}</span>
      </span>
      <TeamRecruitmentBadge open={team.recruitmentOpen} />
      <ChevronRight className={styles.chevron} size={16} aria-hidden="true" />
    </Link>
  )
}
