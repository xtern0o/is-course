import {
  AlertCircle,
  CalendarClock,
  ArrowUpRight,
  LoaderCircle,
  UserRound,
  UsersRound,
} from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { BreadcrumbTrail } from '../../components/navigation/Breadcrumbs'
import { SectionTabs } from '../../components/navigation/SectionTabs'
import { useCurrentUser } from '../../entities/user/api/useCurrentUser'
import { Button } from '../../components/ui/Button'
import { useAssignment } from '../../entities/assignment/api/useTeamAssignments'
import type { AssignmentParameterValue } from '../../entities/assignment/model/assignment'
import { AssignmentStatusBadge } from '../../entities/assignment/ui/AssignmentStatusBadge'
import { useProject } from '../../entities/project/api/useProjectCatalog'
import { useTeamMembers } from '../../entities/team/api/useProjectTeams'
import { SubmissionForm } from '../../features/submission/ui/SubmissionForm'
import { SubmissionHistory } from '../../features/submission/ui/SubmissionHistory'
import { cn } from '../../shared/lib/cn'
import panel from '../../components/ui/PanelHeader.module.css'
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
          { href: '/assignments', label: 'Мои задания' },
          { label: 'Задание' },
        ]}
      />
    )
  }

  const projectPath = `/projects/${project.id}`
  const teamPath = `${projectPath}/teams/${assignment.team.id}`

  return (
    <BreadcrumbTrail
      items={[
        { href: '/assignments', label: 'Мои задания' },
        { href: projectPath, label: project.name },
        { href: teamPath, label: assignment.team.name },
        { label: assignment.task.title },
      ]}
    />
  )
}

const tabs = [
  { id: 'work', label: 'Выполнение' },
  { id: 'brief', label: 'Условие' },
  { id: 'discussion', label: 'Обсуждение' },
] as const

export function AssignmentPage() {
  const { assignmentId = '' } = useParams()
  return <AssignmentWorkspace assignmentId={assignmentId} key={assignmentId} />
}

function AssignmentWorkspace({ assignmentId }: { assignmentId: string }) {
  const [tab, setTab] = useState<(typeof tabs)[number]['id']>('work')
  const { data: currentUser } = useCurrentUser()
  const [renderedAt] = useState(() => Date.now())
  const assignmentQuery = useAssignment(assignmentId)
  const assignment = assignmentQuery.data
  const projectQuery = useProject(
    assignment?.team.projectId ?? '',
    Boolean(assignment),
  )
  const project = projectQuery.data
  const teamMembersQuery = useTeamMembers(
    assignment?.team.id ?? '',
    Boolean(assignment && currentUser),
  )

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
  const taskPath = `/projects/${project.id}/tasks/${assignment.task.id}`
  const projectActive = project.status === 'ACTIVE'
  const isTeamMember =
    teamMembersQuery.data?.some(({ id }) => id === currentUser?.id) ?? false

  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <div className={styles.heroTop}>
          <div className={styles.title}>
            <h1>{assignment.task.title}</h1>
            <AssignmentStatusBadge status={assignment.status} />
          </div>
          <span
            className={cn(
              styles.deadline,
              deadlinePassed && styles.deadlinePassed,
            )}
          >
            <CalendarClock size={18} />
            {deadline
              ? `${deadlinePassed ? 'Срок истёк · ' : ''}${dateTimeFormatter.format(deadline)}`
              : 'Без срока'}
          </span>
        </div>
        <div className={styles.executionMode}>
          {assignment.task.executionMode === 'TEAM' ? (
            <UsersRound size={16} />
          ) : (
            <UserRound size={16} />
          )}
          {assignment.task.executionMode === 'TEAM'
            ? 'Командное задание · Результат общий для команды'
            : 'Индивидуальное задание · Каждый участник сдаёт свой результат'}
          {assignment.completion && (
            <small>
              {assignment.completion.completed} из {assignment.completion.total}{' '}
              выполнили
            </small>
          )}
        </div>
      </header>

      <SectionTabs
        activeId={tab}
        ariaLabel="Разделы задания"
        items={tabs}
        onChange={setTab}
      />

      <div hidden={tab !== 'brief'} className={styles.brief}>
        <section className={styles.parameters}>
          <header className={panel.header}>
            <h2>Условие</h2>
            {currentUser?.id === project.manager.id && (
              <Link className={styles.taskLink} to={taskPath}>
                Открыть задание <ArrowUpRight size={16} />
              </Link>
            )}
          </header>
          <p className={styles.briefText}>
            {assignment.instructions || 'Условие задания недоступно'}
          </p>
        </section>
        <section className={styles.parameters}>
          <header className={panel.header}>
            <h2>Параметры команды</h2>
            <time
              className={styles.assignedAt}
              dateTime={assignment.assignedAt}
            >
              Назначено{' '}
              {dateTimeFormatter.format(new Date(assignment.assignedAt))}
            </time>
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
      </div>

      <div
        hidden={tab === 'brief'}
        className={cn(
          styles.workspace,
          tab === 'discussion' && styles.discussionWorkspace,
        )}
      >
        <SubmissionHistory
          individual={assignment.task.executionMode === 'INDIVIDUAL'}
          assignmentId={assignment.id}
          discussionOnly={tab === 'discussion'}
        />
        {isTeamMember && (
          <div hidden={tab !== 'work'}>
            <SubmissionForm
              assignmentId={assignment.id}
              teamSubmission={assignment.task.executionMode === 'TEAM'}
              available={projectActive}
              deadlinePassed={deadlinePassed}
              status={assignment.status}
            />
          </div>
        )}
      </div>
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
