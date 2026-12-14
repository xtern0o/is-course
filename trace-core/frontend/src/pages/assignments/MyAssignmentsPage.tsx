import {
  AlertCircle,
  CalendarRange,
  ChevronDown,
  ListTodo,
  LoaderCircle,
  RotateCcw,
} from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { SectionTabs } from '../../components/navigation/SectionTabs'
import { Button } from '../../components/ui/Button'
import type { AssignmentDeadlineFilter } from '../../entities/assignment/api/assignment-api'
import {
  useCurrentUserAssignmentProjects,
  useCurrentUserAssignments,
} from '../../entities/assignment/api/useTeamAssignments'
import {
  isAssignmentStatus,
  type AssignmentStatus,
} from '../../entities/assignment/model/assignment'
import { AssignmentSummaryRow } from '../../entities/assignment/ui/AssignmentSummaryRow'
import { cn } from '../../shared/lib/cn'
import { useRealtimeEvent } from '../../shared/realtime/model/realtime-store'
import { useRealtimeAttention } from '../../shared/realtime/model/useRealtimeAttention'
import styles from './MyAssignmentsPage.module.css'

const statusTabs = [
  { id: 'ASSIGNED', label: 'Активные' },
  { id: 'SUBMITTED', label: 'На проверке' },
  { id: 'REVISION_REQUIRED', label: 'Требуют доработки' },
  { id: 'COMPLETED', label: 'Завершённые' },
] as const

const emptyStateText: Record<
  AssignmentStatus,
  { title: string; description: string }
> = {
  ASSIGNED: {
    title: 'Активных заданий нет',
    description: 'Новые назначения появятся здесь',
  },
  SUBMITTED: {
    title: 'Ничего не ожидает проверки',
    description: 'Отправленные результаты будут собраны здесь',
  },
  REVISION_REQUIRED: {
    title: 'Доработок нет',
    description: 'Все рассмотренные результаты в порядке',
  },
  COMPLETED: {
    title: 'Завершённых заданий пока нет',
    description: 'Принятые результаты останутся доступны в истории',
  },
}

export function MyAssignmentsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const statusParam = searchParams.get('status')
  const status = isAssignmentStatus(statusParam) ? statusParam : 'ASSIGNED'
  const projectId = searchParams.get('project') || undefined
  const deadline = parseDeadlineFilter(searchParams.get('deadline'))
  const filters = { status, projectId, deadline }
  const assignmentsQuery = useCurrentUserAssignments(filters)
  const projectsQuery = useCurrentUserAssignmentProjects()
  const assignments =
    assignmentsQuery.data?.pages.flatMap(({ content }) => content) ?? []
  const isLoadingAssignments =
    assignmentsQuery.isPending ||
    (deadline === 'overdue' &&
      assignmentsQuery.isFetching &&
      assignments.length === 0)
  const filtersApplied = Boolean(projectId || deadline !== 'all')
  const emptyState = emptyStateText[status]
  const realtimeSignal = useRealtimeEvent(
    ['ASSIGNMENT_CHANGED', 'SUBMISSIONS_CHANGED', 'REVIEW_CHANGED'],
    (event) => event.scope === 'USER',
  )
  const realtimeAttention = useRealtimeAttention(realtimeSignal)

  const updateFilters = (
    values: Partial<
      Record<'status' | 'project' | 'deadline', string | undefined>
    >,
  ) => {
    const next = new URLSearchParams(searchParams)

    Object.entries(values).forEach(([key, value]) => {
      const isDefault =
        (key === 'status' && value === 'ASSIGNED') ||
        (key === 'deadline' && value === 'all')

      if (value && !isDefault) next.set(key, value)
      else next.delete(key)
    })

    setSearchParams(next, { replace: true })
  }

  const resetFilters = () => {
    const next = new URLSearchParams()
    if (status !== 'ASSIGNED') next.set('status', status)
    setSearchParams(next, { replace: true })
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1>Мои задания</h1>
          <p>Текущая работа команд, отправленные результаты и доработки</p>
        </div>
        {!isLoadingAssignments && (
          <span className={styles.loadedCount}>{assignments.length}</span>
        )}
      </header>

      <SectionTabs
        activeId={status}
        ariaLabel="Статусы заданий"
        items={statusTabs}
        onChange={(nextStatus) => updateFilters({ status: nextStatus })}
      />

      <section className={styles.toolbar} aria-label="Фильтры заданий">
        <label className={styles.selectField}>
          <span>Проект</span>
          <div>
            <select
              disabled={projectsQuery.isPending}
              value={projectId ?? ''}
              onChange={(event) =>
                updateFilters({
                  project: event.target.value || undefined,
                })
              }
            >
              <option value="">Все проекты</option>
              {projectsQuery.data?.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
            <ChevronDown size={15} aria-hidden="true" />
          </div>
        </label>

        <label className={styles.selectField}>
          <span>Дедлайн</span>
          <div>
            <select
              value={deadline}
              onChange={(event) =>
                updateFilters({
                  deadline: event.target.value,
                })
              }
            >
              <option value="all">Любой срок</option>
              <option value="overdue">Просроченные</option>
              <option value="week">До 7 дней</option>
              <option value="month">До 30 дней</option>
            </select>
            <ChevronDown size={15} aria-hidden="true" />
          </div>
        </label>

        <div className={styles.toolbarNote}>
          <CalendarRange size={17} aria-hidden="true" />
          <span>
            Задания без срока отображаются только при выборе «Любой срок»
          </span>
        </div>

        {filtersApplied && (
          <Button onClick={resetFilters} size="small" variant="ghost">
            <RotateCcw size={15} />
            Сбросить
          </Button>
        )}
      </section>

      <div className={styles.resultsHeader}>
        <p>
          {isLoadingAssignments
            ? 'Загружаем задания'
            : assignments.length > 0
              ? `Показано: ${assignments.length}`
              : 'Задания не найдены'}
        </p>
      </div>

      <main
        className={cn(
          styles.results,
          realtimeAttention && styles.realtimeAttention,
        )}
        key={`${status}-${projectId ?? 'all'}-${deadline}`}
      >
        {isLoadingAssignments && <AssignmentListSkeleton />}

        {!isLoadingAssignments &&
          assignmentsQuery.isError &&
          assignments.length === 0 && (
            <PageState
              description="Проверьте соединение и повторите запрос"
              title="Не удалось загрузить задания"
              onRetry={() => void assignmentsQuery.refetch()}
            />
          )}

        {!isLoadingAssignments &&
          !assignmentsQuery.isError &&
          assignments.length === 0 && (
            <PageState
              description={
                filtersApplied
                  ? 'Попробуйте изменить проект или срок'
                  : emptyState.description
              }
              title={filtersApplied ? 'Ничего не найдено' : emptyState.title}
              onReset={filtersApplied ? resetFilters : undefined}
            />
          )}

        {assignments.length > 0 && (
          <section className={styles.list} aria-label="Список заданий">
            {assignments.map((assignment) => (
              <AssignmentSummaryRow
                assignment={assignment}
                key={assignment.id}
              />
            ))}
          </section>
        )}
      </main>

      {assignmentsQuery.hasNextPage && (
        <div className={styles.loadMore}>
          <Button
            disabled={assignmentsQuery.isFetchingNextPage}
            onClick={() => void assignmentsQuery.fetchNextPage()}
            variant="secondary"
          >
            {assignmentsQuery.isFetchingNextPage && (
              <LoaderCircle className={styles.spinner} size={16} />
            )}
            {assignmentsQuery.isFetchingNextPage ? 'Загружаем' : 'Показать ещё'}
          </Button>
        </div>
      )}
    </div>
  )
}

function PageState({
  title,
  description,
  onRetry,
  onReset,
}: {
  title: string
  description: string
  onRetry?: () => void
  onReset?: () => void
}) {
  return (
    <section className={styles.state} role={onRetry ? 'alert' : undefined}>
      {onRetry ? <AlertCircle size={22} /> : <ListTodo size={22} />}
      <h2>{title}</h2>
      <p>{description}</p>
      {onRetry && (
        <Button onClick={onRetry} variant="secondary">
          Повторить
        </Button>
      )}
      {onReset && (
        <Button onClick={onReset} variant="secondary">
          Очистить фильтры
        </Button>
      )}
    </section>
  )
}

function AssignmentListSkeleton() {
  return (
    <div className={styles.skeleton} aria-busy="true">
      <span />
      <span />
      <span />
      <span />
    </div>
  )
}

function parseDeadlineFilter(value: string | null): AssignmentDeadlineFilter {
  return value === 'overdue' || value === 'week' || value === 'month'
    ? value
    : 'all'
}
