import { CalendarClock, ChevronRight, ListTodo } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { cn } from '../../../shared/lib/cn'
import type { TaskSummary } from '../model/task'
import styles from './TaskRow.module.css'

const deadlineFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

const createdAtFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

export function TaskRow({
  task,
  to,
  compact = false,
}: {
  task: TaskSummary
  to: string
  compact?: boolean
}) {
  const [renderedAt] = useState(() => Date.now())
  const deadlinePassed =
    task.deadlineAt !== null && new Date(task.deadlineAt).getTime() < renderedAt

  return (
    <Link className={cn(styles.row, compact && styles.compact)} to={to}>
      <span className={styles.icon} aria-hidden="true">
        <ListTodo size={17} />
      </span>
      <span className={styles.main}>
        <strong>{task.title}</strong>
        <span>
          {task.executionMode === 'TEAM' ? 'Командное' : 'Индивидуальное'} ·{' '}
          создано {createdAtFormatter.format(new Date(task.createdAt))}
        </span>
      </span>
      <span className={cn(styles.deadline, deadlinePassed && styles.expired)}>
        <CalendarClock size={14} aria-hidden="true" />
        {task.deadlineAt
          ? `до ${deadlineFormatter.format(new Date(task.deadlineAt))}`
          : 'Без срока'}
      </span>
      <ChevronRight className={styles.chevron} size={16} aria-hidden="true" />
    </Link>
  )
}
