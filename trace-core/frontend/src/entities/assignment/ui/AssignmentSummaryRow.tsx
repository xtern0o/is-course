import {
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  ListTodo,
  UserRound,
  UsersRound,
} from 'lucide-react'
import { useEffect, useState } from 'react'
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
  const [now, setNow] = useState(() => Date.now())
  const parsedDeadline = assignment.deadlineAt
    ? Date.parse(assignment.deadlineAt)
    : NaN
  const deadlineAt = Number.isFinite(parsedDeadline) ? parsedDeadline : null
  const finished = assignment.status === 'COMPLETED'

  useEffect(() => {
    if (deadlineAt === null || finished || deadlineAt <= now) return

    const remaining = deadlineAt - Date.now()
    // Browsers limit the duration of a timer to a signed 32-bit integer.
    const timer = window.setTimeout(
      () => setNow(Date.now()),
      Math.min(Math.max(1, remaining), 2_147_483_647),
    )
    return () => window.clearTimeout(timer)
  }, [deadlineAt, finished, now])

  const overdue = deadlineAt !== null && deadlineAt <= now && !finished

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
        {deadlineAt !== null
          ? `${overdue ? 'Просрочено' : 'До'} ${deadlineFormatter.format(deadlineAt)}`
          : 'Без срока'}
      </span>

      <AssignmentStatusBadge status={assignment.status} />
      <ChevronRight className={styles.chevron} size={17} aria-hidden="true" />
    </Link>
  )
}
