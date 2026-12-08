import { CalendarClock, ListTodo } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Assignment } from '../model/assignment'
import styles from './AssignmentRow.module.css'
import { AssignmentStatusBadge } from './AssignmentStatusBadge'

const deadlineFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

export function AssignmentRow({ assignment }: { assignment: Assignment }) {
  return (
    <Link className={styles.row} to={`/assignments/${assignment.id}`}>
      <span className={styles.icon} aria-hidden="true">
        <ListTodo size={17} />
      </span>
      <span className={styles.main}>
        <strong>{assignment.task.title}</strong>
        <span>
          <CalendarClock size={14} aria-hidden="true" />
          {assignment.task.deadlineAt
            ? `до ${deadlineFormatter.format(new Date(assignment.task.deadlineAt))}`
            : 'без срока'}
        </span>
      </span>
      <AssignmentStatusBadge status={assignment.status} />
    </Link>
  )
}
