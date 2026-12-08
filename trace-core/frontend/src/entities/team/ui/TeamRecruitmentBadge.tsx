import { cn } from '../../../shared/lib/cn'
import styles from './TeamRecruitmentBadge.module.css'

export function TeamRecruitmentBadge({ open }: { open: boolean }) {
  return (
    <span className={cn(styles.badge, open && styles.open)}>
      <span aria-hidden="true" />
      {open ? 'Набор открыт' : 'Набор закрыт'}
    </span>
  )
}
