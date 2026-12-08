import { cn } from '../../../shared/lib/cn'
import {
  getAssignmentStatusLabel,
  type AssignmentStatus,
} from '../model/assignment'
import styles from './AssignmentStatusBadge.module.css'

export function AssignmentStatusBadge({
  status,
}: {
  status: AssignmentStatus
}) {
  return (
    <span
      className={cn(
        styles.badge,
        status === 'SUBMITTED' && styles.submitted,
        status === 'REVISION_REQUIRED' && styles.revision,
        status === 'COMPLETED' && styles.completed,
      )}
    >
      {getAssignmentStatusLabel(status)}
    </span>
  )
}
