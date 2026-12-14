import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Folder,
} from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { useCurrentUserAssignments } from '../../entities/assignment/api/useTeamAssignments'
import { useCurrentUserProjects } from '../../entities/project/api/useProjectCatalog'
import type { AssignmentSummary } from '../../entities/assignment/model/assignment'
import { useCurrentUser } from '../../entities/user/api/useCurrentUser'
import type { ProjectSummary } from '../../entities/project/model/project'
import {
  usePendingReviews,
  useSubmissionReviews,
} from '../../entities/review/api/useSubmissionReviews'
import { useSubmissionHistory } from '../../entities/submission/api/useSubmissionHistory'
import { getUserInitials } from '../../entities/user/model/user'
import { useRealtimeEvent } from '../../shared/realtime/model/realtime-store'
import { useRealtimeAttention } from '../../shared/realtime/model/useRealtimeAttention'
import { cn } from '../../shared/lib/cn'
import { addDays, dateKey, groupAgenda, startOfWeek } from './agenda'
import styles from './DashboardPage.module.css'

const longDate = new Intl.DateTimeFormat('ru-RU', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})
const shortDate = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'short',
})
const timeOfDay = new Intl.DateTimeFormat('ru-RU', {
  hour: '2-digit',
  minute: '2-digit',
})
const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']

export function DashboardPage() {
  const today = new Date()
  const [{ offset, direction }, setWeek] = useState<{
    offset: number
    direction: 'next' | 'previous' | null
  }>({ offset: 0, direction: null })
  const [selectedDay, setSelectedDay] = useState<Date | null>(null)
  const week = addDays(startOfWeek(today), offset * 7)
  const active = useCurrentUserAssignments({
    status: 'ASSIGNED',
    deadline: 'all',
  })
  const revisions = useCurrentUserAssignments({
    status: 'REVISION_REQUIRED',
    deadline: 'all',
  })
  const reviews = usePendingReviews()
  const participating = useCurrentUserProjects('participating')
  const managed = useCurrentUserProjects('managed')
  const agendaAttention = useRealtimeAttention(
    useRealtimeEvent(
      ['ASSIGNMENT_CHANGED', 'SUBMISSIONS_CHANGED', 'REVIEW_CHANGED'],
      (event) => event.scope === 'USER',
    ),
  )
  const reviewAttention = useRealtimeAttention(
    useRealtimeEvent(
      ['SUBMISSIONS_CHANGED', 'REVIEW_CHANGED'],
      (event) => event.scope === 'USER',
    ),
  )
  const { entries, groups } = groupAgenda(
    active.data?.pages.flatMap(({ content }) => content) ?? [],
    revisions.data?.pages.flatMap(({ content }) => content) ?? [],
    today,
    week,
    selectedDay,
  )
  const visibleGroups = groups.filter(({ entries }) => entries.length > 0)
  const firstRevision = visibleGroups
    .flatMap(({ entries }) => entries)
    .find(({ assignment }) => assignment.status === 'REVISION_REQUIRED')
    ?.assignment.id
  const daysWithWork = new Set(
    entries.flatMap(({ deadline }) => (deadline ? [dateKey(deadline)] : [])),
  )
  const pending = reviews.data?.pages.flatMap(({ content }) => content) ?? []
  const projects = new Map<string, { project: ProjectSummary; label: string }>([
    ...(participating.data?.pages.flatMap(({ content }) =>
      content.map(
        (project) => [project.id, { project, label: 'Участвую' }] as const,
      ),
    ) ?? []),
    ...(managed.data?.pages.flatMap(({ content }) =>
      content.map(
        (project) => [project.id, { project, label: 'Управляю' }] as const,
      ),
    ) ?? []),
  ])

  const shiftWeek = (step: -1 | 1) => {
    setWeek(({ offset }) => ({
      offset: offset + step,
      direction: step === 1 ? 'next' : 'previous',
    }))
    setSelectedDay(null)
  }

  return (
    <div className={styles.page}>
      <header className={styles.heading}>
        <h1>Главная</h1>
        <time dateTime={today.toISOString()}>
          <CalendarDays size={20} />
          {longDate.format(today)}
        </time>
      </header>

      <section className={styles.calendar} aria-label="Календарь заданий">
        <Button
          size="icon"
          variant="ghost"
          type="button"
          aria-label="Предыдущая неделя"
          onClick={() => shiftWeek(-1)}
        >
          <ChevronLeft size={20} />
        </Button>
        <div className={styles.weekViewport}>
          <div
            key={offset}
            className={styles.week}
            data-direction={direction ?? undefined}
          >
            {weekdays.map((weekday, index) => {
              const day = addDays(week, index)
              const key = dateKey(day)
              const isToday = key === dateKey(today)
              const selected = selectedDay
                ? key === dateKey(selectedDay)
                : isToday
              const hasWork = daysWithWork.has(key)
              return (
                <button
                  key={key}
                  className={cn(styles.day, selected && styles.selectedDay)}
                  type="button"
                  aria-current={isToday ? 'date' : undefined}
                  aria-pressed={selectedDay ? selected : false}
                  aria-label={`${longDate.format(day)}${hasWork ? ', есть задания' : ''}`}
                  onClick={() =>
                    setSelectedDay(selectedDay && selected ? null : day)
                  }
                >
                  <span>
                    {weekday} {day.getDate()}
                  </span>
                  <span
                    className={cn(styles.dot, hasWork && styles.hasWork)}
                    aria-hidden="true"
                  />
                </button>
              )
            })}
          </div>
        </div>
        <Button
          size="icon"
          variant="ghost"
          type="button"
          aria-label="Следующая неделя"
          onClick={() => shiftWeek(1)}
        >
          <ChevronRight size={20} />
        </Button>
      </section>

      <div className={styles.columns}>
        <section
          className={cn(styles.panel, agendaAttention && styles.attention)}
        >
          <header className={styles.panelHeader}>
            <h2>Мои задания</h2>
            <Link to="/assignments">
              Все задания <ArrowUpRight size={16} />
            </Link>
          </header>
          {selectedDay && (
            <Button
              className={styles.reset}
              size="small"
              variant="ghost"
              onClick={() => setSelectedDay(null)}
            >
              Показать неделю целиком
            </Button>
          )}
          {visibleGroups.map(({ title, entries }) => (
            <section key={title} className={styles.group}>
              <h3>{title}</h3>
              {entries.map(({ assignment, deadline }) => {
                const revision = assignment.status === 'REVISION_REQUIRED'
                const href = `/assignments/${assignment.id}`
                return (
                  <article className={styles.assignment} key={assignment.id}>
                    <div
                      className={cn(
                        styles.when,
                        deadline && deadline < today && styles.overdue,
                      )}
                    >
                      {deadline && (
                        <time dateTime={deadline.toISOString()}>
                          {dateKey(deadline) === dateKey(today)
                            ? timeOfDay.format(deadline)
                            : shortDate.format(deadline)}
                        </time>
                      )}
                    </div>
                    <div className={styles.details}>
                      <Link className={styles.titleLink} to={href}>
                        {assignment.taskTitle}
                      </Link>
                      <p>
                        {assignment.projectName} · {assignment.teamName}
                      </p>
                      {revision && (
                        <span className={styles.revision}>На доработке</span>
                      )}
                      {assignment.id === firstRevision && (
                        <RevisionComment assignment={assignment} />
                      )}
                    </div>
                    {assignment.id === firstRevision && (
                      <Button asChild size="small" variant="primary">
                        <Link to={href}>Продолжить</Link>
                      </Button>
                    )}
                  </article>
                )
              })}
            </section>
          ))}
          {!visibleGroups.length && !active.isError && !revisions.isError && (
            <p className={styles.state} role="status">
              {active.isPending || revisions.isPending
                ? 'Загружаем задания…'
                : active.hasNextPage || revisions.hasNextPage
                  ? 'Среди загруженных заданий на этот период ничего нет.'
                  : 'На выбранный период заданий нет.'}
            </p>
          )}
          {(active.isError || revisions.isError) && (
            <div className={styles.state} role="alert">
              Не удалось загрузить все задания.{' '}
              <Button
                type="button"
                size="small"
                onClick={() => {
                  void active.refetch()
                  void revisions.refetch()
                }}
              >
                Повторить
              </Button>
            </div>
          )}
          {(active.hasNextPage || revisions.hasNextPage) && (
            <Button
              className={styles.more}
              type="button"
              size="small"
              disabled={active.isFetching || revisions.isFetching}
              onClick={() => {
                if (active.hasNextPage) void active.fetchNextPage()
                if (revisions.hasNextPage) void revisions.fetchNextPage()
              }}
            >
              Загрузить ещё задания
            </Button>
          )}
        </section>

        <div className={styles.secondary}>
          <section
            className={cn(styles.panel, reviewAttention && styles.attention)}
          >
            <header className={styles.panelHeader}>
              <h2>На проверку</h2>
              {reviews.data && (
                <span>
                  {pending.length}
                  {reviews.hasNextPage && '+'}
                </span>
              )}
            </header>
            {pending.slice(0, 4).map((item) => (
              <Link
                className={styles.sideRow}
                key={item.id}
                to={`/reviews?submission=${encodeURIComponent(item.id)}`}
              >
                <span className={styles.avatar} aria-hidden="true">
                  {getUserInitials(item.submittedBy)}
                </span>
                <span className={styles.details}>
                  <strong>{item.taskTitle}</strong>
                  <small>
                    {item.submittedBy.displayName} · Попытка{' '}
                    {item.attemptNumber}
                  </small>
                </span>
                <ChevronRight size={18} />
              </Link>
            ))}
            {!pending.length && !reviews.isError && (
              <p className={styles.state} role="status">
                {reviews.isPending ? 'Загружаем работы…' : 'Очередь пуста.'}
              </p>
            )}
            {reviews.isError && (
              <div className={styles.state} role="alert">
                Не удалось загрузить очередь.{' '}
                <Button
                  type="button"
                  size="small"
                  onClick={() => void reviews.refetch()}
                >
                  Повторить
                </Button>
              </div>
            )}
            <Link className={styles.footerLink} to="/reviews">
              Открыть очередь <ArrowRight size={17} />
            </Link>
          </section>

          <section className={styles.panel}>
            <header className={styles.panelHeader}>
              <h2>Мои проекты</h2>
            </header>
            {[...projects.values()].slice(0, 4).map(({ project, label }) => (
              <Link
                className={styles.sideRow}
                key={project.id}
                to={`/projects/${project.id}`}
              >
                <Folder className={styles.folder} size={27} />
                <span className={styles.details}>
                  <strong>{project.name}</strong>
                  <small>{label}</small>
                </span>
                <ChevronRight size={18} />
              </Link>
            ))}
            {!projects.size && !participating.isError && !managed.isError && (
              <p className={styles.state} role="status">
                {participating.isPending || managed.isPending
                  ? 'Загружаем проекты…'
                  : 'У вас пока нет проектов.'}
              </p>
            )}
            {(participating.isError || managed.isError) && (
              <div className={styles.state} role="alert">
                Не удалось загрузить все проекты.{' '}
                <Button
                  type="button"
                  size="small"
                  onClick={() => {
                    void participating.refetch()
                    void managed.refetch()
                  }}
                >
                  Повторить
                </Button>
              </div>
            )}
            <div className={styles.projectLinks}>
              <Link to="/projects/participating">Участвую</Link>
              <Link to="/projects/managed">Управляю</Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}

function RevisionComment({ assignment }: { assignment: AssignmentSummary }) {
  const { data: user } = useCurrentUser()
  const history = useSubmissionHistory(assignment.id)
  const latest = history.data?.pages
    .flatMap(({ content }) => content)
    .find(
      (submission) =>
        assignment.executionMode === 'TEAM' ||
        submission.submittedBy.id === user?.id,
    )
  const results = useSubmissionReviews(latest ? [latest.id] : [])
  const review = latest && results.get(latest.id)?.data
  return review?.decision === 'REVISION_REQUIRED' && review.comment ? (
    <blockquote className={styles.comment}>{review.comment}</blockquote>
  ) : null
}
