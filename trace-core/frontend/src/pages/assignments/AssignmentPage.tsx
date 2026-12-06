import {
  AlertCircle,
  ArrowLeft,
  CalendarClock,
  FolderKanban,
  ListChecks,
  LoaderCircle,
  UserRound,
  UsersRound,
} from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { BreadcrumbTrail } from '../../components/navigation/Breadcrumbs'
import { Button } from '../../components/ui/Button'
import { useAssignment } from '../../entities/assignment/api/useTeamAssignments'
import type { AssignmentParameterValue } from '../../entities/assignment/model/assignment'
import { AssignmentStatusBadge } from '../../entities/assignment/ui/AssignmentStatusBadge'
import { useProject } from '../../entities/project/api/useProjectCatalog'
import { SubmissionForm } from '../../features/submission/ui/SubmissionForm'
import { SubmissionHistory } from '../../features/submission/ui/SubmissionHistory'
import { cn } from '../../shared/lib/cn'
import styles from './AssignmentPage.module.css'

const dateTimeFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

const dateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

export function AssignmentBreadcrumb() {
  const { assignmentId = '' } = useParams()
  const assignmentQuery = useAssignment(assignmentId)
  const assignment = assignmentQuery.data
  const projectQuery = useProject(
    assignment?.team.projectId ?? '',
    Boolean(assignment),
  )
  const project = projectQuery.data

  if (!assignment || !project) {
    return (
      <BreadcrumbTrail
        items={[
          { href: '/projects/catalog', label: 'Проекты' },
          { label: 'Задание' },
        ]}
      />
    )
  }

  const projectPath = `/projects/${project.id}`
  const teamPath = `${projectPath}/teams/${assignment.team.id}`
  const taskPath = `${projectPath}/tasks/${assignment.task.id}`

  return (
    <BreadcrumbTrail
      items={[
        { href: '/projects/catalog', label: 'Проекты' },
        { href: projectPath, label: project.name },
        { href: `${projectPath}/teams`, label: 'Команды' },
        { href: teamPath, label: assignment.team.name },
        { href: taskPath, label: 'Задание' },
        { label: assignment.task.title },
      ]}
    />
  )
}

export function AssignmentPage() {
  const { assignmentId = '' } = useParams()
  const [renderedAt] = useState(() => Date.now())
  const assignmentQuery = useAssignment(assignmentId)
  const assignment = assignmentQuery.data
  const projectQuery = useProject(
    assignment?.team.projectId ?? '',
    Boolean(assignment),
  )
  const project = projectQuery.data

  if (assignmentQuery.isPending || (assignment && projectQuery.isPending)) {
    return (
      <div className={styles.state} aria-live="polite">
        <LoaderCircle className={styles.spinner} size={20} />
        Загружаем задание
      </div>
    )
  }

  if (
    !assignment ||
    !project ||
    assignmentQuery.isError ||
    projectQuery.isError
  ) {
    return (
      <section className={styles.state} role="alert">
        <AlertCircle size={22} />
        <h1>Не удалось открыть задание</h1>
        <p>Назначение не найдено или у вас нет к нему доступа</p>
        <Button asChild variant="secondary">
          <Link to="/assignments">Вернуться к заданиям</Link>
        </Button>
      </section>
    )
  }

  const deadline = assignment.task.deadlineAt
    ? new Date(assignment.task.deadlineAt)
    : null
  const deadlinePassed = deadline !== null && deadline.getTime() < renderedAt
  const projectActive = project.status === 'ACTIVE'

  return (
    <div className={styles.page}>
      <Link className={styles.backLink} to="/assignments">
        <ArrowLeft size={15} />К моим заданиям
      </Link>

      <header className={styles.hero}>
        <div className={styles.heroTop}>
          <div className={styles.statusGroup}>
            <AssignmentStatusBadge status={assignment.status} />
            <span className={styles.executionMode}>
              {assignment.task.executionMode === 'TEAM' ? (
                <UsersRound size={14} />
              ) : (
                <UserRound size={14} />
              )}
              {assignment.task.executionMode === 'TEAM'
                ? 'Командное'
                : 'Индивидуальное'}
              {assignment.completion && (
                <small>
                  {assignment.completion.completed} из{' '}
                  {assignment.completion.total}
                </small>
              )}
            </span>
          </div>
          <span
            className={cn(
              styles.deadline,
              deadlinePassed && styles.deadlinePassed,
            )}
          >
            <CalendarClock size={15} />
            {deadline
              ? `${deadlinePassed ? 'Срок истёк' : 'До'} ${dateTimeFormatter.format(deadline)}`
              : 'Без срока'}
          </span>
        </div>

        <h1>{assignment.task.title}</h1>

        <div className={styles.meta}>
          <Link to={`/projects/${project.id}`}>
            <FolderKanban size={16} />
            <span>
              <small>Проект</small>
              <strong>{project.name}</strong>
            </span>
          </Link>
          <Link to={`/projects/${project.id}/teams/${assignment.team.id}`}>
            <UsersRound size={16} />
            <span>
              <small>Команда</small>
              <strong>{assignment.team.name}</strong>
            </span>
          </Link>
          <Link to={`/projects/${project.id}/tasks/${assignment.task.id}`}>
            <ListChecks size={16} />
            <span>
              <small>Описание</small>
              <strong>Открыть задание</strong>
            </span>
          </Link>
          <span className={styles.assignedAt}>
            Назначено{' '}
            {dateTimeFormatter.format(new Date(assignment.assignedAt))}
          </span>
        </div>
      </header>

      <section className={styles.parameters}>
        <header>
          <div>
            <h2>Параметры команды</h2>
            <p>Индивидуальные условия этого назначения</p>
          </div>
          <span>{assignment.parameterValues.length}</span>
        </header>

        {assignment.parameterValues.length > 0 ? (
          <div className={styles.parameterGrid}>
            {assignment.parameterValues.map((parameterValue) => (
              <ParameterValue
                key={parameterValue.parameter.id}
                value={parameterValue}
              />
            ))}
          </div>
        ) : (
          <div className={styles.noParameters}>
            Для этого задания не заданы отдельные параметры
          </div>
        )}
      </section>

      <main className={styles.workspace}>
        <SubmissionForm
          assignmentId={assignment.id}
          available={projectActive}
          deadlinePassed={deadlinePassed}
          status={assignment.status}
        />
        <SubmissionHistory assignmentId={assignment.id} />
      </main>
    </div>
  )
}

function ParameterValue({ value }: { value: AssignmentParameterValue }) {
  return (
    <article className={styles.parameter}>
      <span>
        {value.parameter.name}
        {value.parameter.required && <small>обязательный</small>}
      </span>
      <strong>{formatParameterValue(value)}</strong>
      {value.parameter.description && <p>{value.parameter.description}</p>}
    </article>
  )
}

function formatParameterValue(value: AssignmentParameterValue) {
  if (value.parameter.dataType === 'BOOLEAN') {
    return value.value === 'true' ? 'Да' : 'Нет'
  }

  if (value.parameter.dataType === 'DATE') {
    const date = new Date(value.value)
    return Number.isNaN(date.getTime())
      ? value.value
      : dateFormatter.format(date)
  }

  return value.value
}
