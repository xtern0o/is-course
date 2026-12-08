import {
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  ListTodo,
  UserRound,
  UsersRound,
} from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { cn } from '../../../shared/lib/cn'
import type { AssignmentSummary } from '../model/assignment'
import styles from './AssignmentSummaryRow.module.css'
import { AssignmentStatusBadge } from './AssignmentStatusBadge'

const deadlineFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

export function AssignmentSummaryRow({
  assignment,
}: {
  assignment: AssignmentSummary
}) {
  const [renderedAt] = useState(() => Date.now())
  const deadline = assignment.deadlineAt
    ? new Date(assignment.deadlineAt)
    : null
  const overdue =
    deadline !== null &&
    deadline.getTime() < renderedAt &&
    assignment.status !== 'COMPLETED'

  return (
    <Link className={styles.row} to={`/assignments/${assignment.id}`}>
      <span className={styles.icon} aria-hidden="true">
        {assignment.status === 'COMPLETED' ? (
          <CheckCircle2 size={18} />
        ) : (
          <ListTodo size={18} />
        )}
      </span>

      <span className={styles.main}>
        <strong>{assignment.taskTitle}</strong>
        <span>{assignment.projectName}</span>
      </span>

      <span className={styles.team}>
        {assignment.executionMode === 'TEAM' ? (
          <UsersRound size={15} aria-hidden="true" />
        ) : (
          <UserRound size={15} aria-hidden="true" />
        )}
        {assignment.teamName}
      </span>

      <span className={cn(styles.deadline, overdue && styles.overdue)}>
        <CalendarClock size={15} aria-hidden="true" />
        {deadline
          ? `${overdue ? 'Просрочено' : 'До'} ${deadlineFormatter.format(deadline)}`
          : 'Без срока'}
      </span>

      <AssignmentStatusBadge status={assignment.status} />
      <ChevronRight className={styles.chevron} size={17} aria-hidden="true" />
    </Link>
  )
}
