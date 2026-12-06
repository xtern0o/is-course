import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  CheckCheck,
  ClipboardCheck,
  ListTodo,
  LoaderCircle,
  RotateCcw,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { AssignmentSummaryRow } from '../../entities/assignment/ui/AssignmentSummaryRow'
import { useCurrentUserAssignments } from '../../entities/assignment/api/useTeamAssignments'
import type { AssignmentSummary } from '../../entities/assignment/model/assignment'
import { usePendingReviews } from '../../entities/review/api/useSubmissionReviews'
import type { PendingReviewSubmission } from '../../entities/review/model/review'
import { useCurrentUser } from '../../entities/user/api/useCurrentUser'
import { getUserInitials } from '../../entities/user/model/user'
import { cn } from '../../shared/lib/cn'
import { useRealtimeEvent } from '../../shared/realtime/model/realtime-store'
import { useRealtimeAttention } from '../../shared/realtime/model/useRealtimeAttention'
import styles from './DashboardPage.module.css'

const dateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'long',
})

const dateTimeFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
})

export function DashboardPage() {
  const currentUserQuery = useCurrentUser()
  const activeQuery = useCurrentUserAssignments({
    status: 'ASSIGNED',
    deadline: 'all',
  })
  const revisionQuery = useCurrentUserAssignments({
    status: 'REVISION_REQUIRED',
    deadline: 'all',
  })
  const pendingReviewQuery = usePendingReviews()
  const assignmentSignal = useRealtimeEvent(
    ['ASSIGNMENT_CHANGED', 'SUBMISSIONS_CHANGED', 'REVIEW_CHANGED'],
    (event) => event.scope === 'USER',
  )
  const reviewSignal = useRealtimeEvent(
    ['SUBMISSIONS_CHANGED', 'REVIEW_CHANGED'],
    (event) => event.scope === 'USER',
  )
  const assignmentsAttention = useRealtimeAttention(assignmentSignal)
  const reviewsAttention = useRealtimeAttention(reviewSignal)

  const active = flatten(activeQuery.data?.pages)
  const revisions = flatten(revisionQuery.data?.pages)
  const pendingReviews =
    pendingReviewQuery.data?.pages.flatMap(({ content }) => content) ?? []
  const deadlines = active
    .filter(
      (assignment): assignment is AssignmentSummary & { deadlineAt: string } =>
        assignment.deadlineAt !== null,
    )
    .sort(
      (left, right) =>
        new Date(left.deadlineAt).getTime() -
        new Date(right.deadlineAt).getTime(),
    )

  const activeCount = formatLoadedCount(active.length, activeQuery.hasNextPage)
  const revisionCount = formatLoadedCount(
    revisions.length,
    revisionQuery.hasNextPage,
  )
  const reviewCount = formatLoadedCount(
    pendingReviews.length,
    pendingReviewQuery.hasNextPage,
  )

  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <div>
          <h1>Главная</h1>
          <p>
            {currentUserQuery.data
              ? `${currentUserQuery.data.displayName}, здесь собрана работа, которая требует внимания`
              : 'Задания, дедлайны и проверки в одном месте'}
          </p>
        </div>
        <time dateTime={new Date().toISOString()}>
          {dateFormatter.format(new Date())}
        </time>
      </header>

      <section className={styles.summary} aria-label="Краткая сводка">
        <SummaryCard
          attention={assignmentsAttention}
          icon={ListTodo}
          label="Текущие задания"
          loading={activeQuery.isPending}
          tone="primary"
          value={activeCount}
        />
        <SummaryCard
          attention={assignmentsAttention}
          icon={CalendarClock}
          label="Ближайший дедлайн"
          loading={activeQuery.isPending}
          tone="neutral"
          value={formatNearestDeadline(deadlines[0]?.deadlineAt)}
        />
        <SummaryCard
          attention={assignmentsAttention}
          icon={RotateCcw}
          label="На доработке"
          loading={revisionQuery.isPending}
          tone="danger"
          value={revisionCount}
        />
        <SummaryCard
          attention={reviewsAttention}
          icon={ClipboardCheck}
          label="Ожидают проверки"
          loading={pendingReviewQuery.isPending}
          tone="success"
          value={reviewCount}
        />
      </section>

      <main className={styles.dashboardGrid}>
        <DashboardSection
          attention={assignmentsAttention}
          actionHref="/assignments?status=ASSIGNED"
          actionLabel="Все задания"
          className={styles.currentSection}
          description="Активная работа ваших команд"
          icon={ListTodo}
          title="Текущие задания"
        >
          <AssignmentList
            assignments={active.slice(0, 4)}
            emptyDescription="Новые назначения появятся здесь"
            emptyTitle="Активных заданий нет"
            error={activeQuery.isError}
            loading={activeQuery.isPending}
            onRetry={() => void activeQuery.refetch()}
          />
        </DashboardSection>

        <DashboardSection
          attention={assignmentsAttention}
          actionHref="/assignments?status=ASSIGNED"
          actionLabel="Все сроки"
          className={styles.deadlineSection}
          description="Ближайшие сроки активных заданий"
          icon={CalendarClock}
          title="Ближайшие дедлайны"
        >
          <DeadlineList
            assignments={deadlines.slice(0, 4)}
            error={activeQuery.isError}
            loading={activeQuery.isPending}
            onRetry={() => void activeQuery.refetch()}
          />
        </DashboardSection>

        <DashboardSection
          attention={assignmentsAttention}
          actionHref="/assignments?status=REVISION_REQUIRED"
          actionLabel="Все доработки"
          className={styles.revisionSection}
          description="Результаты с замечаниями проверяющего"
          icon={RotateCcw}
          title="Требуют доработки"
        >
          <AssignmentList
            assignments={revisions.slice(0, 3)}
            emptyDescription="Все рассмотренные результаты в порядке"
            emptyTitle="Доработок нет"
            error={revisionQuery.isError}
            loading={revisionQuery.isPending}
            onRetry={() => void revisionQuery.refetch()}
          />
        </DashboardSection>

        <DashboardSection
          attention={reviewsAttention}
          actionHref="/reviews"
          actionLabel="Открыть очередь"
          className={styles.reviewSection}
          description="Попытки из ваших проектов и команд"
          icon={ClipboardCheck}
          title="Ожидают проверки"
        >
          <PendingReviewList
            error={pendingReviewQuery.isError}
            items={pendingReviews.slice(0, 4)}
            loading={pendingReviewQuery.isPending}
            onRetry={() => void pendingReviewQuery.refetch()}
          />
        </DashboardSection>
      </main>
    </div>
  )
}

function SummaryCard({
  icon: Icon,
  label,
  value,
  tone,
  loading,
  attention = false,
}: {
  icon: typeof ListTodo
  label: string
  value: string
  tone: 'primary' | 'neutral' | 'danger' | 'success'
  loading: boolean
  attention?: boolean
}) {
  return (
    <article
      className={cn(styles.summaryCard, attention && styles.realtimeAttention)}
    >
      <span className={cn(styles.summaryIcon, styles[tone])}>
        <Icon size={18} />
      </span>
      <div>
        <span>{label}</span>
        {loading ? (
          <LoaderCircle className={styles.spinner} size={18} />
        ) : (
          <strong>{value}</strong>
        )}
      </div>
    </article>
  )
}

function DashboardSection({
  title,
  description,
  actionHref,
  actionLabel,
  icon: Icon,
  className,
  attention = false,
  children,
}: {
  title: string
  description: string
  actionHref: string
  actionLabel: string
  icon: typeof ListTodo
  className?: string
  attention?: boolean
  children: React.ReactNode
}) {
  return (
    <section
      className={cn(
        styles.section,
        className,
        attention && styles.realtimeAttention,
      )}
    >
      <header className={styles.sectionHeader}>
        <div className={styles.sectionTitle}>
          <span>
            <Icon size={17} />
          </span>
          <div>
            <h2>{title}</h2>
            <p>{description}</p>
          </div>
        </div>
        <Link to={actionHref}>
          {actionLabel}
          <ArrowRight size={15} />
        </Link>
      </header>
      {children}
    </section>
  )
}

function AssignmentList({
  assignments,
  loading,
  error,
  emptyTitle,
  emptyDescription,
  onRetry,
}: {
  assignments: AssignmentSummary[]
  loading: boolean
  error: boolean
  emptyTitle: string
  emptyDescription: string
  onRetry: () => void
}) {
  if (loading) return <SectionLoading />
  if (error && assignments.length === 0)
    return <SectionError onRetry={onRetry} />
  if (assignments.length === 0) {
    return <SectionEmpty description={emptyDescription} title={emptyTitle} />
  }

  return (
    <div className={styles.assignmentList}>
      {assignments.map((assignment) => (
        <AssignmentSummaryRow assignment={assignment} key={assignment.id} />
      ))}
    </div>
  )
}

function DeadlineList({
  assignments,
  loading,
  error,
  onRetry,
}: {
  assignments: Array<AssignmentSummary & { deadlineAt: string }>
  loading: boolean
  error: boolean
  onRetry: () => void
}) {
  if (loading) return <SectionLoading />
  if (error && assignments.length === 0)
    return <SectionError onRetry={onRetry} />
  if (assignments.length === 0) {
    return (
      <SectionEmpty
        description="У активных заданий пока нет ограничений по сроку"
        title="Ближайших сроков нет"
      />
    )
  }

  return (
    <div className={styles.deadlineList}>
      {assignments.map((assignment) => (
        <DeadlineRow assignment={assignment} key={assignment.id} />
      ))}
    </div>
  )
}

function DeadlineRow({
  assignment,
}: {
  assignment: AssignmentSummary & { deadlineAt: string }
}) {
  const progress = getDeadlineProgress(assignment)

  return (
    <Link className={styles.deadlineRow} to={`/assignments/${assignment.id}`}>
      <div className={styles.deadlineTop}>
        <span>
          <strong>{assignment.taskTitle}</strong>
          <small>{assignment.projectName}</small>
        </span>
        <time
          className={progress.overdue ? styles.overdue : undefined}
          dateTime={assignment.deadlineAt}
        >
          {progress.overdue ? 'Срок истёк' : dateFormatter.format(progress.end)}
        </time>
      </div>
      <div className={styles.progressTrack} aria-hidden="true">
        <span
          className={progress.overdue ? styles.overdueProgress : undefined}
          style={{ width: `${progress.percent}%` }}
        />
      </div>
      <div className={styles.deadlineMeta}>
        <span>{assignment.teamName}</span>
        <span>
          {progress.elapsedDays} из {progress.totalDays} дней
        </span>
      </div>
    </Link>
  )
}

function PendingReviewList({
  items,
  loading,
  error,
  onRetry,
}: {
  items: PendingReviewSubmission[]
  loading: boolean
  error: boolean
  onRetry: () => void
}) {
  if (loading) return <SectionLoading />
  if (error && items.length === 0) return <SectionError onRetry={onRetry} />
  if (items.length === 0) {
    return (
      <SectionEmpty
        description="Новые попытки доступных вам команд появятся здесь"
        title="Очередь пуста"
      />
    )
  }

  return (
    <div className={styles.reviewList}>
      {items.map((item) => (
        <Link className={styles.reviewRow} key={item.id} to="/reviews">
          <span className={styles.avatar}>
            {getUserInitials(item.submittedBy)}
          </span>
          <span className={styles.reviewMain}>
            <strong>{item.taskTitle}</strong>
            <small>
              {item.projectName} / {item.teamName}
            </small>
          </span>
          <span className={styles.reviewAuthor}>
            {item.submittedBy.displayName}
            <small>попытка {item.attemptNumber}</small>
          </span>
          <span className={styles.reviewTime}>
            <time dateTime={item.submittedAt}>
              {dateTimeFormatter.format(new Date(item.submittedAt))}
            </time>
            {item.attachmentCount > 0 && (
              <small>{item.attachmentCount} файл(а)</small>
            )}
          </span>
          <ArrowRight size={16} />
        </Link>
      ))}
    </div>
  )
}

function SectionLoading() {
  return (
    <div className={styles.sectionState} aria-live="polite">
      <LoaderCircle className={styles.spinner} size={19} />
      Загружаем данные
    </div>
  )
}

function SectionError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className={styles.sectionState} role="alert">
      <AlertCircle size={19} />
      <span>Не удалось загрузить данные</span>
      <button onClick={onRetry} type="button">
        Повторить
      </button>
    </div>
  )
}

function SectionEmpty({
  title,
  description,
}: {
  title: string
  description: string
}) {
  return (
    <div className={styles.sectionState}>
      <CheckCheck size={19} />
      <strong>{title}</strong>
      <span>{description}</span>
    </div>
  )
}

function flatten(pages: Array<{ content: AssignmentSummary[] }> | undefined) {
  return pages?.flatMap(({ content }) => content) ?? []
}

function formatLoadedCount(count: number, hasNextPage: boolean) {
  return hasNextPage ? `${count}+` : String(count)
}

function formatNearestDeadline(deadlineAt?: string) {
  if (!deadlineAt) return 'Нет'

  const days = Math.ceil(
    (new Date(deadlineAt).getTime() - Date.now()) / 86_400_000,
  )
  if (days < 0) return 'Просрочено'
  if (days === 0) return 'Сегодня'
  if (days === 1) return 'Завтра'
  return `${days} дн.`
}

function getDeadlineProgress(
  assignment: AssignmentSummary & { deadlineAt: string },
) {
  const start = new Date(assignment.assignedAt).getTime()
  const end = new Date(assignment.deadlineAt).getTime()
  const now = Date.now()
  const duration = Math.max(end - start, 86_400_000)
  const elapsed = Math.min(Math.max(now - start, 0), duration)

  return {
    end: new Date(end),
    overdue: now > end,
    percent: Math.max(2, Math.round((elapsed / duration) * 100)),
    elapsedDays: Math.min(
      Math.ceil(elapsed / 86_400_000),
      Math.ceil(duration / 86_400_000),
    ),
    totalDays: Math.ceil(duration / 86_400_000),
  }
}
