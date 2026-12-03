import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronUp,
  Circle,
  Clock3,
  Code2,
  Flag,
  Goal,
  ListTodo,
  LockKeyhole,
  Settings2,
  UsersRound,
} from 'lucide-react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { setProjectMilestoneCompletion } from '../../entities/project/api/project-api'
import {
  projectKeys,
  useProject,
  useProjectProgress,
} from '../../entities/project/api/useProjectCatalog'
import {
  getProjectStatusLabel,
  getProjectTypeLabel,
  type Project,
  type ProjectMilestone,
  type ProjectProgress,
  type ProjectStatus,
} from '../../entities/project/model/project'
import { useProjectTasks } from '../../entities/task/api/useProjectTasks'
import {
  formatPendingApplicationCount,
  usePendingProjectApplications,
} from '../../entities/team-application/api/useCurrentUserApplications'
import type { TaskSummary } from '../../entities/task/model/task'
import { useProjectTeamPreview } from '../../entities/team/api/useProjectTeams'
import type { TeamSummary } from '../../entities/team/model/team'
import { TeamRow } from '../../entities/team/ui/TeamRow'
import { useCurrentUser } from '../../entities/user/api/useCurrentUser'
import {
  getUserInitials,
  getUserRoleLabel,
} from '../../entities/user/model/user'
import { cn } from '../../shared/lib/cn'
import { getProjectDetailDemoData } from './project-detail-demo-data'
import styles from './ProjectPage.module.css'

const dateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

const shortDateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'short',
})

export function ProjectBreadcrumb() {
  const { projectId = '' } = useParams()
  const demo = import.meta.env.DEV
    ? getProjectDetailDemoData(projectId)
    : undefined
  const projectQuery = useProject(projectId, !demo)

  return demo?.project.name ?? projectQuery.data?.name ?? 'Проект'
}

export function ProjectPage() {
  const { projectId = '' } = useParams()
  const queryClient = useQueryClient()
  const [demoProgress, setDemoProgress] = useState<ProjectProgress>()
  const demo = import.meta.env.DEV
    ? getProjectDetailDemoData(projectId)
    : undefined
  const projectQuery = useProject(projectId, !demo)
  const currentUserQuery = useCurrentUser()
  const project = demo?.project ?? projectQuery.data
  const relatedQueriesEnabled = !demo && projectQuery.isSuccess
  const progressQuery = useProjectProgress(projectId, relatedQueriesEnabled)
  const teamsQuery = useProjectTeamPreview(projectId, relatedQueriesEnabled)
  const isManager =
    Boolean(demo) ||
    Boolean(
      project &&
      currentUserQuery.data &&
      project.manager.id === currentUserQuery.data.id,
    )
  const pendingApplicationsQuery = usePendingProjectApplications(
    projectId,
    !demo && isManager,
  )
  const pendingApplicationCount =
    pendingApplicationsQuery.data?.content.length ?? 0
  const tasksQuery = useProjectTasks(
    projectId,
    relatedQueriesEnabled && isManager,
  )
  const completionMutation = useMutation({
    mutationFn: ({
      milestone,
      completed,
    }: {
      milestone: ProjectMilestone
      completed: boolean
    }) => setProjectMilestoneCompletion(milestone.id, completed),
    onSuccess: (updated) => {
      queryClient.setQueryData<ProjectProgress>(
        projectKeys.progress(projectId),
        (current) =>
          current
            ? buildProgress(
                current.milestones.map((milestone) =>
                  milestone.id === updated.id ? updated : milestone,
                ),
              )
            : current,
      )
    },
  })

  if (!demo && projectQuery.isPending) return <ProjectPageSkeleton />

  if (!project) {
    return (
      <section className={styles.pageState} role="alert">
        <AlertCircle size={24} aria-hidden="true" />
        <h1>Не удалось открыть проект</h1>
        <p>Проект не найден или у вас нет доступа к нему</p>
        <Button asChild variant="secondary">
          <Link to="/projects/catalog">Вернуться в каталог</Link>
        </Button>
      </section>
    )
  }

  const progress = demoProgress ?? demo?.progress ?? progressQuery.data
  const teams = demo?.teams ?? teamsQuery.data?.content
  const tasks = demo?.tasks ?? tasksQuery.data?.content

  return (
    <div className={styles.page}>
      <Link className={styles.backLink} to="/projects/catalog">
        <ArrowLeft size={15} aria-hidden="true" />К каталогу
      </Link>

      <ProjectHeader project={project} isManager={isManager} />

      <nav className={styles.sectionNavigation} aria-label="Разделы проекта">
        <a href="#overview">Обзор</a>
        <a href="#milestones">Этапы</a>
        <a href="#teams">Команды</a>
        <a href="#tasks">Задания</a>
        {isManager && !demo && (
          <Link
            className={styles.applicationsLink}
            to={`/projects/${project.id}/applications`}
          >
            Заявки
            {pendingApplicationCount > 0 && (
              <span>
                {formatPendingApplicationCount(
                  pendingApplicationCount,
                  pendingApplicationsQuery.data?.last ?? true,
                )}
              </span>
            )}
          </Link>
        )}
      </nav>

      <section className={styles.overviewGrid} id="overview">
        <article className={styles.goalCard}>
          <span className={styles.cardIcon} aria-hidden="true">
            <Goal size={18} />
          </span>
          <div>
            <span className={styles.eyebrow}>Цель проекта</span>
            <p>{project.goal || 'Цель проекта пока не сформулирована'}</p>
          </div>
        </article>

        <ProgressOverview
          progress={progress}
          pending={!demo && progressQuery.isPending}
          failed={!demo && progressQuery.isError}
          onRetry={() => void progressQuery.refetch()}
        />
      </section>

      <ProjectMilestonesSection
        canManage={
          isManager &&
          (project.status === 'DRAFT' || project.status === 'ACTIVE')
        }
        progress={progress}
        pending={!demo && progressQuery.isPending}
        failed={!demo && progressQuery.isError}
        updatingMilestoneId={
          completionMutation.isPending
            ? completionMutation.variables.milestone.id
            : undefined
        }
        onSetCompleted={(milestone, completed) => {
          if (!progress) return
          if (demo) {
            setDemoProgress(
              buildProgress(
                progress.milestones.map((item) =>
                  item.id === milestone.id
                    ? {
                        ...item,
                        completed,
                        completedAt: completed
                          ? new Date().toISOString()
                          : null,
                      }
                    : item,
                ),
              ),
            )
            return
          }
          completionMutation.mutate({ milestone, completed })
        }}
        onRetry={() => void progressQuery.refetch()}
      />

      <div className={styles.collectionsGrid}>
        <ProjectTeamsSection
          projectId={project.id}
          teams={teams}
          hasMore={!demo && Boolean(teamsQuery.data && !teamsQuery.data.last)}
          pending={!demo && teamsQuery.isPending}
          failed={!demo && teamsQuery.isError}
          onRetry={() => void teamsQuery.refetch()}
        />

        <ProjectTasksSection
          tasks={tasks}
          hasMore={Boolean(
            tasks &&
            (tasks.length > 3 ||
              (!demo && tasksQuery.data && !tasksQuery.data.last)),
          )}
          isManager={isManager}
          pending={!demo && isManager && tasksQuery.isPending}
          failed={!demo && isManager && tasksQuery.isError}
          onRetry={() => void tasksQuery.refetch()}
        />
      </div>
    </div>
  )
}

function ProjectHeader({
  project,
  isManager,
}: {
  project: Project
  isManager: boolean
}) {
  const TypeIcon = project.type === 'EDUCATIONAL' ? BookOpen : Code2

  return (
    <header className={styles.hero}>
      <div className={styles.heroTop}>
        <div className={styles.badges}>
          <span
            className={cn(
              styles.badge,
              project.type === 'EDUCATIONAL'
                ? styles.educational
                : styles.development,
            )}
          >
            <TypeIcon size={14} aria-hidden="true" />
            {getProjectTypeLabel(project.type)}
          </span>
          <ProjectStatusBadge status={project.status} />
          {isManager && (
            <span className={styles.managerBadge}>Вы управляете</span>
          )}
        </div>
        {isManager && (
          <Button asChild variant="secondary">
            <Link to={`/projects/${project.id}/manage`}>
              <Settings2 size={16} />
              Управлять
            </Link>
          </Button>
        )}
      </div>

      <div className={styles.heroText}>
        <h1>{project.name}</h1>
        <p>{project.description || 'Описание проекта пока не добавлено'}</p>
      </div>

      <div className={styles.projectMeta}>
        <div className={styles.manager}>
          <span className={styles.avatar} aria-hidden="true">
            {getUserInitials(project.manager)}
          </span>
          <span>
            <small>Управляющий</small>
            <strong>{project.manager.displayName}</strong>
            <em>{getUserRoleLabel(project.manager.role)}</em>
          </span>
        </div>

        <div className={styles.metaItem}>
          <CalendarDays size={17} aria-hidden="true" />
          <span>
            <small>Создан</small>
            <strong>{formatDate(project.createdAt)}</strong>
          </span>
        </div>

        {project.completedAt && (
          <div className={styles.metaItem}>
            <Flag size={17} aria-hidden="true" />
            <span>
              <small>Завершён</small>
              <strong>{formatDate(project.completedAt)}</strong>
            </span>
          </div>
        )}
      </div>
    </header>
  )
}

function ProgressOverview({
  progress,
  pending,
  failed,
  onRetry,
}: {
  progress?: ProjectProgress
  pending: boolean
  failed: boolean
  onRetry: () => void
}) {
  const animatedPercent = useAnimatedNumber(progress?.progressPercent ?? 0)
  const displayCurrent = progress ? getDisplayCurrentMilestone(progress) : null
  const hasSkipped = Boolean(
    progress?.milestones.some((milestone, index, milestones) =>
      isSkippedMilestone(milestone, index, milestones),
    ),
  )

  return (
    <article className={styles.progressCard}>
      <div className={styles.progressHeading}>
        <div>
          <span className={styles.eyebrow}>Общий прогресс</span>
          <strong>{progress ? `${animatedPercent}%` : '—'}</strong>
        </div>
        {progress && (
          <span>
            {progress.completedCount} из {progress.totalCount}
          </span>
        )}
      </div>

      {pending && <span className={styles.progressSkeleton} />}

      {failed && (
        <InlineError message="Прогресс недоступен" onRetry={onRetry} />
      )}

      {progress && (
        <>
          <div
            className={styles.progressTrack}
            role="progressbar"
            aria-label="Прогресс проекта"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress.progressPercent}
          >
            <span style={{ width: `${animatedPercent}%` }} />
          </div>
          <div className={styles.currentMilestone}>
            <Flag size={16} aria-hidden="true" />
            <span>
              <small>Текущий этап</small>
              <strong>
                {displayCurrent?.title ??
                  (hasSkipped
                    ? 'Есть пропущенные этапы'
                    : 'Все этапы завершены')}
              </strong>
            </span>
          </div>
        </>
      )}
    </article>
  )
}

function ProjectMilestonesSection({
  progress,
  pending,
  failed,
  canManage,
  updatingMilestoneId,
  onSetCompleted,
  onRetry,
}: {
  progress?: ProjectProgress
  pending: boolean
  failed: boolean
  canManage: boolean
  updatingMilestoneId?: string
  onSetCompleted: (milestone: ProjectMilestone, completed: boolean) => void
  onRetry: () => void
}) {
  const [expanded, setExpanded] = useState(false)
  const [confirmingMilestoneId, setConfirmingMilestoneId] = useState<string>()
  const timelineViewportRef = useRef<HTMLDivElement>(null)
  const firstMilestoneRef = useRef<HTMLLIElement>(null)
  const milestones = useMemo(
    () => progress?.milestones ?? [],
    [progress?.milestones],
  )
  const hasHiddenMilestones = milestones.length > 1

  useLayoutEffect(() => {
    const frame = requestAnimationFrame(() => {
      const viewport = timelineViewportRef.current
      const firstMilestone = firstMilestoneRef.current
      if (!viewport || !firstMilestone) return

      viewport.style.setProperty(
        '--timeline-collapsed-height',
        `${firstMilestone.offsetHeight + 56}px`,
      )
      viewport.style.setProperty(
        '--timeline-expanded-height',
        `${viewport.scrollHeight}px`,
      )
    })

    return () => cancelAnimationFrame(frame)
  }, [expanded, confirmingMilestoneId, milestones])

  return (
    <section className={styles.section} id="milestones">
      <SectionHeading
        title="Этапы проекта"
        description="Путь от постановки задачи до готового результата"
        count={progress?.totalCount}
      />

      <div className={styles.sectionBody}>
        {pending && <MilestonesSkeleton />}
        {failed && (
          <InlineState
            icon={AlertCircle}
            title="Не удалось загрузить этапы"
            description="Можно повторить запрос, не перезагружая всю страницу"
            onRetry={onRetry}
          />
        )}
        {progress && progress.milestones.length === 0 && (
          <InlineState
            icon={Flag}
            title="Этапы пока не добавлены"
            description="Управляющий ещё не сформировал план проекта"
          />
        )}
        {progress && milestones.length > 0 && (
          <>
            <div
              className={cn(
                styles.timelineViewport,
                expanded && styles.expandedTimeline,
              )}
              ref={timelineViewportRef}
            >
              <ol className={styles.timeline}>
                {milestones.map((milestone) => {
                  const index = milestones.findIndex(
                    ({ id }) => id === milestone.id,
                  )
                  const skipped = isSkippedMilestone(
                    milestone,
                    index,
                    milestones,
                  )
                  return (
                    <MilestoneItem
                      canManage={canManage}
                      confirming={confirmingMilestoneId === milestone.id}
                      current={
                        !skipped &&
                        getDisplayCurrentMilestone(progress)?.id ===
                          milestone.id
                      }
                      index={index}
                      itemRef={index === 0 ? firstMilestoneRef : undefined}
                      key={milestone.id}
                      milestone={milestone}
                      skipped={skipped}
                      updating={updatingMilestoneId === milestone.id}
                      onMarkerClick={() => {
                        if (!canManage || updatingMilestoneId) return
                        if (confirmingMilestoneId === milestone.id) {
                          onSetCompleted(milestone, !milestone.completed)
                          setConfirmingMilestoneId(undefined)
                          return
                        }
                        setConfirmingMilestoneId(milestone.id)
                      }}
                    />
                  )
                })}
              </ol>
              {hasHiddenMilestones && (
                <button
                  aria-expanded={expanded}
                  className={styles.timelineReveal}
                  onClick={() => {
                    setExpanded((current) => !current)
                    setConfirmingMilestoneId(undefined)
                  }}
                  type="button"
                >
                  {expanded ? (
                    <ChevronUp size={16} />
                  ) : (
                    <ChevronDown size={16} />
                  )}
                  {expanded
                    ? 'Свернуть этапы'
                    : `Показать все этапы (${milestones.length})`}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  )
}

function MilestoneItem({
  milestone,
  index,
  current,
  skipped,
  canManage,
  confirming,
  updating,
  onMarkerClick,
  itemRef,
}: {
  milestone: ProjectMilestone
  index: number
  current: boolean
  skipped: boolean
  canManage: boolean
  confirming: boolean
  updating: boolean
  onMarkerClick: () => void
  itemRef?: React.RefObject<HTMLLIElement | null>
}) {
  const markerContent = confirming ? (
    <Check size={20} strokeWidth={3} />
  ) : milestone.completed ? (
    <Check size={20} strokeWidth={3} />
  ) : (
    index + 1
  )

  return (
    <li
      className={cn(
        styles.milestone,
        milestone.completed && styles.completedMilestone,
        current && styles.currentMilestoneItem,
        skipped && styles.skippedMilestone,
        confirming && styles.confirmingMilestone,
      )}
      ref={itemRef}
    >
      {canManage ? (
        <button
          aria-label={
            confirming
              ? 'Подтвердить изменение этапа'
              : milestone.completed
                ? 'Вернуть этап в работу'
                : 'Отметить этап выполненным'
          }
          className={styles.milestoneMarker}
          disabled={updating}
          onClick={onMarkerClick}
          type="button"
        >
          {markerContent}
        </button>
      ) : (
        <span className={styles.milestoneMarker} aria-hidden="true">
          {markerContent}
        </span>
      )}
      <div>
        <div className={styles.milestoneTitle}>
          <h3>{milestone.title}</h3>
          {current && <span>Сейчас</span>}
          {skipped && <span>Пропущен</span>}
          {milestone.completed && <span>Готово</span>}
        </div>
        {confirming && (
          <span className={styles.confirmationHint}>
            Нажмите на маркер ещё раз, чтобы подтвердить
          </span>
        )}
        <p>{milestone.description || 'Описание этапа не добавлено'}</p>
        {milestone.completedAt && (
          <time dateTime={milestone.completedAt}>
            Завершён {formatDate(milestone.completedAt)}
          </time>
        )}
      </div>
    </li>
  )
}

function ProjectTeamsSection({
  projectId,
  teams,
  hasMore,
  pending,
  failed,
  onRetry,
}: {
  projectId: string
  teams?: TeamSummary[]
  hasMore: boolean
  pending: boolean
  failed: boolean
  onRetry: () => void
}) {
  return (
    <section className={styles.section} id="teams">
      <SectionHeading
        title="Команды"
        description="Рабочие группы проекта"
        count={teams?.length}
        to={`/projects/${projectId}/teams`}
      />
      <div className={cn(styles.sectionBody, styles.collectionBody)}>
        {pending && <CardsSkeleton count={3} />}
        {failed && (
          <InlineState
            icon={AlertCircle}
            title="Не удалось загрузить команды"
            description="Повторите запрос через несколько секунд"
            onRetry={onRetry}
          />
        )}
        {teams && teams.length === 0 && (
          <InlineState
            icon={UsersRound}
            title="Команд пока нет"
            description="Они появятся здесь после создания"
          />
        )}
        {teams && teams.length > 0 && (
          <div className={styles.teamList}>
            {teams.map((team) => (
              <TeamRow
                compact
                key={team.id}
                team={team}
                to={`/projects/${team.projectId}/teams/${team.id}`}
              />
            ))}
          </div>
        )}
        {hasMore && (
          <p className={styles.collectionNote}>Показаны первые 3 команды</p>
        )}
      </div>
    </section>
  )
}

function ProjectTasksSection({
  tasks,
  hasMore,
  isManager,
  pending,
  failed,
  onRetry,
}: {
  tasks?: TaskSummary[]
  hasMore: boolean
  isManager: boolean
  pending: boolean
  failed: boolean
  onRetry: () => void
}) {
  const visibleTasks = tasks
    ? [...tasks].sort(compareTasksByDeadline).slice(0, 3)
    : undefined

  return (
    <section className={styles.section} id="tasks">
      <SectionHeading
        title="Задания"
        description="Ближайшие задания проекта"
        count={visibleTasks?.length}
      />
      <div className={cn(styles.sectionBody, styles.collectionBody)}>
        {!isManager && (
          <InlineState
            icon={LockKeyhole}
            title="Сводка доступна управляющему"
            description="Свои назначения можно открыть в разделе «Мои задания»"
          />
        )}
        {isManager && pending && <TasksSkeleton />}
        {isManager && failed && (
          <InlineState
            icon={AlertCircle}
            title="Не удалось загрузить задания"
            description="Повторите запрос через несколько секунд"
            onRetry={onRetry}
          />
        )}
        {isManager && tasks && tasks.length === 0 && (
          <InlineState
            icon={ListTodo}
            title="Заданий пока нет"
            description="Созданные задания появятся в этом блоке"
          />
        )}
        {isManager && visibleTasks && visibleTasks.length > 0 && (
          <div className={styles.taskList}>
            {visibleTasks.map((task) => (
              <article className={styles.task} key={task.id}>
                <span className={styles.taskIcon} aria-hidden="true">
                  <ListTodo size={16} />
                </span>
                <div>
                  <h3>{task.title}</h3>
                  <span>
                    <Clock3 size={13} aria-hidden="true" />
                    {task.deadlineAt
                      ? `до ${shortDateFormatter.format(
                          new Date(task.deadlineAt),
                        )}`
                      : 'без срока'}
                  </span>
                </div>
              </article>
            ))}
          </div>
        )}
        {isManager && hasMore && (
          <p className={styles.collectionNote}>
            Показаны 3 задания с ближайшим дедлайном
          </p>
        )}
      </div>
    </section>
  )
}

function SectionHeading({
  title,
  description,
  count,
  to,
}: {
  title: string
  description: string
  count?: number
  to?: string
}) {
  return (
    <header className={styles.sectionHeading}>
      <div>
        <h2>{to ? <Link to={to}>{title}</Link> : title}</h2>
        <p>{description}</p>
      </div>
      {count !== undefined && <span>{count}</span>}
    </header>
  )
}

function ProjectStatusBadge({ status }: { status: ProjectStatus }) {
  return (
    <span
      className={cn(
        styles.badge,
        status === 'ACTIVE' && styles.active,
        status === 'DRAFT' && styles.draft,
        status === 'COMPLETED' && styles.completed,
        status === 'ARCHIVED' && styles.archived,
      )}
    >
      <Circle size={8} fill="currentColor" aria-hidden="true" />
      {getProjectStatusLabel(status)}
    </span>
  )
}

function InlineError({
  message,
  onRetry,
}: {
  message: string
  onRetry: () => void
}) {
  return (
    <button className={styles.inlineError} type="button" onClick={onRetry}>
      <AlertCircle size={15} aria-hidden="true" />
      {message}. Повторить
    </button>
  )
}

function InlineState({
  icon: Icon,
  title,
  description,
  onRetry,
}: {
  icon: typeof AlertCircle
  title: string
  description: string
  onRetry?: () => void
}) {
  return (
    <div className={styles.inlineState}>
      <Icon size={20} aria-hidden="true" />
      <h3>{title}</h3>
      <p>{description}</p>
      {onRetry && (
        <Button size="small" variant="secondary" onClick={onRetry}>
          Повторить
        </Button>
      )}
    </div>
  )
}

function ProjectPageSkeleton() {
  return (
    <div className={styles.page} aria-busy="true" aria-label="Загрузка проекта">
      <span className={cn(styles.skeleton, styles.backSkeleton)} />
      <div className={styles.heroSkeleton}>
        <span className={cn(styles.skeleton, styles.badgesSkeleton)} />
        <span className={cn(styles.skeleton, styles.titleSkeleton)} />
        <span className={cn(styles.skeleton, styles.textSkeleton)} />
        <span className={cn(styles.skeleton, styles.metaSkeleton)} />
      </div>
      <div className={styles.overviewGrid}>
        <span className={cn(styles.skeleton, styles.cardSkeleton)} />
        <span className={cn(styles.skeleton, styles.cardSkeleton)} />
      </div>
      <span className={cn(styles.skeleton, styles.sectionSkeleton)} />
    </div>
  )
}

function MilestonesSkeleton() {
  return (
    <div className={styles.stackSkeleton} aria-hidden="true">
      {Array.from({ length: 4 }, (_, index) => (
        <span className={styles.skeleton} key={index} />
      ))}
    </div>
  )
}

function CardsSkeleton({ count }: { count: number }) {
  return (
    <div className={styles.stackSkeleton} aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <span className={styles.skeleton} key={index} />
      ))}
    </div>
  )
}

function TasksSkeleton() {
  return <CardsSkeleton count={3} />
}

function formatDate(value: string) {
  return dateFormatter.format(new Date(value))
}

function compareTasksByDeadline(left: TaskSummary, right: TaskSummary) {
  if (!left.deadlineAt && !right.deadlineAt) {
    return (
      new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime()
    )
  }
  if (!left.deadlineAt) return 1
  if (!right.deadlineAt) return -1

  return (
    new Date(left.deadlineAt).getTime() - new Date(right.deadlineAt).getTime()
  )
}

function useAnimatedNumber(target: number) {
  const valueRef = useRef(0)
  const [value, setValue] = useState(0)

  useEffect(() => {
    const startValue = valueRef.current
    const startedAt = performance.now()
    const duration = 650
    let frame = 0

    const animate = (now: number) => {
      const elapsed = Math.min((now - startedAt) / duration, 1)
      const eased = 1 - Math.pow(1 - elapsed, 3)
      const next = Math.round(startValue + (target - startValue) * eased)
      valueRef.current = next
      setValue(next)

      if (elapsed < 1) frame = requestAnimationFrame(animate)
    }

    frame = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(frame)
  }, [target])

  return value
}

function isSkippedMilestone(
  milestone: ProjectMilestone,
  index: number,
  milestones: ProjectMilestone[],
) {
  return (
    !milestone.completed &&
    milestones.slice(index + 1).some(({ completed }) => completed)
  )
}

function getDisplayCurrentMilestone(progress: ProjectProgress) {
  const lastCompletedIndex = progress.milestones.reduce(
    (result, milestone, index) => (milestone.completed ? index : result),
    -1,
  )

  return (
    progress.milestones.find(
      (milestone, index) => !milestone.completed && index > lastCompletedIndex,
    ) ?? null
  )
}

function buildProgress(milestones: ProjectMilestone[]): ProjectProgress {
  const completedCount = milestones.filter(({ completed }) => completed).length
  return {
    milestones,
    completedCount,
    totalCount: milestones.length,
    progressPercent: milestones.length
      ? Math.round((completedCount / milestones.length) * 100)
      : 0,
    currentMilestone: milestones.find(({ completed }) => !completed) ?? null,
  }
}
