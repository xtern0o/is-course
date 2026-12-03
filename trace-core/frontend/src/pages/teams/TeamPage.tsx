import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  FolderKanban,
  Inbox,
  ListTodo,
  LoaderCircle,
  Pencil,
  RefreshCw,
  UserPlus,
  UsersRound,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { useTeamAssignments } from '../../entities/assignment/api/useTeamAssignments'
import type { Assignment } from '../../entities/assignment/model/assignment'
import { AssignmentRow } from '../../entities/assignment/ui/AssignmentRow'
import { useProject } from '../../entities/project/api/useProjectCatalog'
import {
  formatPendingApplicationCount,
  useCurrentUserApplications,
  usePendingTeamApplications,
} from '../../entities/team-application/api/useCurrentUserApplications'
import {
  setTeamRecruitment,
  updateTeam,
  type UpsertTeamPayload,
} from '../../entities/team/api/team-api'
import {
  teamKeys,
  useTeam,
  useTeamMembers,
} from '../../entities/team/api/useProjectTeams'
import { TeamRecruitmentBadge } from '../../entities/team/ui/TeamRecruitmentBadge'
import { useCurrentUser } from '../../entities/user/api/useCurrentUser'
import { IncomingApplicationsPanel } from '../../features/team-application/ui/IncomingApplicationsPanel'
import { TeamApplicationPanel } from '../../features/team-application/ui/TeamApplicationPanel'
import { TeamEditorForm } from '../../features/team-management/ui/TeamEditorForm'
import { TeamMembersPanel } from '../../features/team-management/ui/TeamMembersPanel'
import { cn } from '../../shared/lib/cn'
import {
  getTeamDetailDemoData,
  teamMemberCandidates,
  type TeamDetailDemoData,
} from './team-demo-data'
import styles from './TeamPage.module.css'

type TeamTab = 'overview' | 'members' | 'assignments' | 'applications'

const dateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

const tabs: { id: TeamTab; label: string }[] = [
  { id: 'overview', label: 'Обзор' },
  { id: 'members', label: 'Участники' },
  { id: 'assignments', label: 'Назначенные задания' },
  { id: 'applications', label: 'Заявки' },
]

export function TeamBreadcrumb() {
  const { projectId = '', teamId = '' } = useParams()
  const demo = import.meta.env.DEV
    ? getTeamDetailDemoData(projectId, teamId)
    : undefined
  const teamQuery = useTeam(teamId, !demo)

  return demo?.team.name ?? teamQuery.data?.name ?? 'Команда'
}

export function TeamPage() {
  const { projectId = '', teamId = '' } = useParams()
  const queryClient = useQueryClient()
  const [searchParams] = useSearchParams()
  const requestedTab = searchParams.get('tab')
  const requestedActiveTab = isTeamTab(requestedTab) ? requestedTab : 'overview'
  const initialDemo = useMemo(
    () =>
      import.meta.env.DEV
        ? getTeamDetailDemoData(projectId, teamId)
        : undefined,
    [projectId, teamId],
  )
  const [demoByTeam, setDemoByTeam] = useState<
    Record<string, TeamDetailDemoData>
  >({})
  const [editingTeamId, setEditingTeamId] = useState<string | null>(null)
  const [teamPreview, setTeamPreview] = useState<UpsertTeamPayload>()
  const demo = demoByTeam[teamId] ?? initialDemo
  const editing = editingTeamId === teamId
  const teamQuery = useTeam(teamId, !demo)
  const projectQuery = useProject(projectId, !demo)
  const currentUserQuery = useCurrentUser()
  const membersQuery = useTeamMembers(teamId, !demo && teamQuery.isSuccess)
  const assignmentsQuery = useTeamAssignments(
    teamId,
    !demo && teamQuery.isSuccess && requestedActiveTab === 'assignments',
  )
  const team = demo?.team ?? teamQuery.data
  const project = demo?.project ?? projectQuery.data
  const members = demo?.members ?? membersQuery.data
  const assignments =
    demo?.assignments ??
    assignmentsQuery.data?.pages.flatMap(({ content }) => content)
  const isManager =
    Boolean(demo) || currentUserQuery.data?.id === project?.manager.id
  const activeTab =
    requestedActiveTab === 'applications' && !isManager
      ? 'overview'
      : requestedActiveTab
  const pendingApplicationsQuery = usePendingTeamApplications(
    teamId,
    !demo && isManager,
  )
  const pendingApplicationCount =
    pendingApplicationsQuery.data?.content.length ?? 0
  const isMember = Boolean(
    currentUserQuery.data &&
    members?.some(({ id }) => id === currentUserQuery.data?.id),
  )
  const editable = project?.status === 'DRAFT' || project?.status === 'ACTIVE'
  const applicationsQuery = useCurrentUserApplications(
    !demo && Boolean(currentUserQuery.data) && !isManager && !isMember,
  )
  const latestApplication = applicationsQuery.data?.content.find(
    ({ team: applicationTeam }) => applicationTeam.id === teamId,
  )

  const updateDemo = (
    change: (current: TeamDetailDemoData) => TeamDetailDemoData,
  ) => {
    setDemoByTeam((current) => {
      const currentTeam = current[teamId] ?? initialDemo
      if (!currentTeam) return current
      return { ...current, [teamId]: change(currentTeam) }
    })
  }

  const updateMutation = useMutation({
    mutationFn: (payload: UpsertTeamPayload) => updateTeam(teamId, payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(teamKeys.detail(teamId), updated)
      void queryClient.invalidateQueries({
        queryKey: teamKeys.project(projectId),
      })
      setEditingTeamId(null)
      setTeamPreview(undefined)
    },
  })

  const recruitmentMutation = useMutation({
    mutationFn: (open: boolean) => setTeamRecruitment(teamId, open),
    onSuccess: (updated) => {
      queryClient.setQueryData(teamKeys.detail(teamId), updated)
      void queryClient.invalidateQueries({
        queryKey: teamKeys.project(projectId),
      })
    },
  })

  const saveTeam = (payload: UpsertTeamPayload) => {
    if (demo) {
      updateDemo((current) => ({
        ...current,
        team: { ...current.team, ...payload },
      }))
      setEditingTeamId(null)
      setTeamPreview(undefined)
      return
    }
    updateMutation.mutate(payload)
  }

  const changeRecruitment = () => {
    if (!team) return
    const open = !team.recruitmentOpen
    if (demo) {
      updateDemo((current) => ({
        ...current,
        team: { ...current.team, recruitmentOpen: open },
      }))
      return
    }
    recruitmentMutation.mutate(open)
  }

  if (!demo && (teamQuery.isPending || projectQuery.isPending)) {
    return <TeamPageSkeleton />
  }

  if (!team || !project) {
    return (
      <section className={styles.pageState} role="alert">
        <AlertCircle size={22} />
        <h1>Не удалось открыть команду</h1>
        <p>Команда не найдена или у вас нет доступа</p>
        <Button asChild variant="secondary">
          <Link to={`/projects/${projectId}/teams`}>Вернуться к командам</Link>
        </Button>
      </section>
    )
  }

  const displayedName = editing
    ? teamPreview?.name || 'Название команды'
    : team.name
  const displayedDescription = editing
    ? teamPreview?.description || 'Описание команды пока не добавлено'
    : team.description || 'Описание команды пока не добавлено'

  return (
    <div className={styles.page}>
      <Link
        className={styles.backLink}
        to={`/projects/${team.projectId}/teams`}
      >
        <ArrowLeft size={15} />К командам
      </Link>

      <header className={styles.hero}>
        <div className={styles.heroTop}>
          <div className={styles.heroMeta}>
            <TeamRecruitmentBadge open={team.recruitmentOpen} />
            <span className={styles.createdAt}>
              <CalendarDays size={14} />
              Создана {dateFormatter.format(new Date(team.createdAt))}
            </span>
          </div>
          {isManager && editable && (
            <Button
              onClick={() => {
                if (editing) {
                  setEditingTeamId(null)
                  setTeamPreview(undefined)
                } else {
                  setEditingTeamId(teamId)
                  setTeamPreview({
                    name: team.name,
                    description: team.description,
                  })
                }
              }}
              variant="secondary"
            >
              {editing ? <X size={16} /> : <Pencil size={16} />}
              {editing ? 'Закрыть' : 'Редактировать'}
            </Button>
          )}
        </div>
        <h1>{displayedName}</h1>
        <p>{displayedDescription}</p>
      </header>

      {editing && (
        <section className={styles.editPanel}>
          <div className={styles.editHeading}>
            <span>Основная информация</span>
            <p>Изменения увидят все участники проекта</p>
          </div>
          <TeamEditorForm
            initialValues={{
              name: team.name,
              description: team.description,
            }}
            pending={updateMutation.isPending}
            submitLabel="Сохранить изменения"
            onCancel={() => {
              setEditingTeamId(null)
              setTeamPreview(undefined)
            }}
            onChange={setTeamPreview}
            onSubmit={saveTeam}
          />
        </section>
      )}

      <nav className={styles.tabs} aria-label="Разделы команды">
        {tabs
          .filter((tab) => tab.id !== 'applications' || isManager)
          .map((tab) => (
            <Link
              aria-current={activeTab === tab.id ? 'page' : undefined}
              className={cn(
                styles.tab,
                activeTab === tab.id && styles.activeTab,
              )}
              key={tab.id}
              to={tab.id === 'overview' ? '.' : `?tab=${tab.id}`}
            >
              {tab.label}
              {tab.id === 'members' && members && <span>{members.length}</span>}
              {tab.id === 'applications' && pendingApplicationCount > 0 && (
                <span className={styles.notificationCount}>
                  {formatPendingApplicationCount(
                    pendingApplicationCount,
                    pendingApplicationsQuery.data?.last ?? true,
                  )}
                </span>
              )}
            </Link>
          ))}
      </nav>

      <main className={styles.tabPanel} key={activeTab}>
        {activeTab === 'overview' && (
          <div className={styles.overviewStack}>
            <TeamOverview
              canManage={isManager && editable}
              memberCount={members?.length}
              membersPending={!demo && membersQuery.isPending}
              projectId={project.id}
              projectName={project.name}
              recruitmentOpen={team.recruitmentOpen}
              recruitmentPending={recruitmentMutation.isPending}
              onRecruitmentChange={changeRecruitment}
            />
            {!isManager && !isMember && (
              <TeamApplicationPanel
                application={latestApplication}
                enabled={project.status === 'ACTIVE' && team.recruitmentOpen}
                loading={!demo && applicationsQuery.isPending}
                recruitmentOpen={team.recruitmentOpen}
                teamId={team.id}
              />
            )}
          </div>
        )}

        {activeTab === 'members' && (
          <TeamMembersPanel
            demo={Boolean(demo)}
            demoCandidates={teamMemberCandidates}
            demoProjectTeams={demo?.projectTeams}
            editable={editable}
            failed={!demo && membersQuery.isError}
            manager={isManager}
            members={members}
            pending={!demo && membersQuery.isPending}
            projectId={project.id}
            teamId={team.id}
            onDemoMembersChange={(change) =>
              updateDemo((current) => ({
                ...current,
                members: change(current.members),
              }))
            }
            onRetry={() => void membersQuery.refetch()}
          />
        )}

        {activeTab === 'assignments' && (
          <AssignmentsPanel
            assignments={assignments}
            failed={!demo && assignmentsQuery.isError}
            hasMore={Boolean(!demo && assignmentsQuery.hasNextPage)}
            loadingMore={!demo && assignmentsQuery.isFetchingNextPage}
            pending={!demo && assignmentsQuery.isPending}
            onLoadMore={() => void assignmentsQuery.fetchNextPage()}
            onRetry={() => void assignmentsQuery.refetch()}
          />
        )}

        {activeTab === 'applications' &&
          (demo ? (
            <section className={styles.section}>
              <PanelState
                description="В демонстрационной команде входящих заявок нет"
                icon={Inbox}
                title="Новых заявок пока нет"
              />
            </section>
          ) : (
            <IncomingApplicationsPanel scope={{ type: 'team', id: team.id }} />
          ))}
      </main>
    </div>
  )
}

function TeamOverview({
  projectId,
  projectName,
  recruitmentOpen,
  memberCount,
  membersPending,
  canManage,
  recruitmentPending,
  onRecruitmentChange,
}: {
  projectId: string
  projectName: string
  recruitmentOpen: boolean
  memberCount?: number
  membersPending: boolean
  canManage: boolean
  recruitmentPending: boolean
  onRecruitmentChange: () => void
}) {
  return (
    <div className={styles.overviewGrid}>
      <article className={styles.overviewCard}>
        <span className={styles.cardIcon} aria-hidden="true">
          <UsersRound size={18} />
        </span>
        <div>
          <span className={styles.eyebrow}>Состав команды</span>
          <strong>
            {membersPending
              ? 'Загружаем'
              : memberCount === undefined
                ? 'Недоступно'
                : formatMemberCount(memberCount)}
          </strong>
          <p>Участники, которые работают над заданиями команды</p>
        </div>
      </article>

      <Link
        className={cn(styles.overviewCard, styles.projectCard)}
        to={`/projects/${projectId}`}
      >
        <span className={styles.cardIcon} aria-hidden="true">
          <FolderKanban size={18} />
        </span>
        <div>
          <span className={styles.eyebrow}>Проект</span>
          <strong>{projectName}</strong>
          <p>Перейти к этапам, командам и заданиям проекта</p>
        </div>
        <ArrowRight size={17} aria-hidden="true" />
      </Link>

      {canManage && (
        <article className={cn(styles.overviewCard, styles.recruitmentCard)}>
          <span className={styles.cardIcon} aria-hidden="true">
            <UserPlus size={18} />
          </span>
          <div>
            <span className={styles.eyebrow}>Управление набором</span>
            <strong
              className={
                recruitmentOpen
                  ? styles.recruitmentOpen
                  : styles.recruitmentClosed
              }
            >
              {recruitmentOpen ? 'Набор открыт' : 'Набор закрыт'}
            </strong>
            <p>
              {recruitmentOpen
                ? 'Пользователи могут отправлять заявки на вступление'
                : 'Новые заявки в команду сейчас не принимаются'}
            </p>
            <Button
              className={styles.cardAction}
              disabled={recruitmentPending}
              onClick={onRecruitmentChange}
              size="small"
              variant="secondary"
            >
              {recruitmentPending && (
                <LoaderCircle className={styles.spinner} size={14} />
              )}
              {recruitmentOpen ? 'Закрыть набор' : 'Открыть набор'}
            </Button>
          </div>
        </article>
      )}
    </div>
  )
}

function AssignmentsPanel({
  assignments,
  pending,
  failed,
  hasMore,
  loadingMore,
  onRetry,
  onLoadMore,
}: {
  assignments?: Assignment[]
  pending: boolean
  failed: boolean
  hasMore: boolean
  loadingMore: boolean
  onRetry: () => void
  onLoadMore: () => void
}) {
  return (
    <section className={styles.section}>
      <SectionHeader
        count={assignments?.length}
        description="Задания проекта, назначенные этой команде"
        title="Назначенные задания"
      />
      {pending && <PanelSkeleton rows={4} />}
      {failed && !assignments?.length && (
        <PanelState
          icon={AlertCircle}
          title="Не удалось загрузить задания"
          description="Повторите запрос через несколько секунд"
          onRetry={onRetry}
        />
      )}
      {assignments && assignments.length === 0 && (
        <PanelState
          icon={ListTodo}
          title="Заданий пока нет"
          description="Назначенные команде задания появятся в этом разделе"
        />
      )}
      {assignments && assignments.length > 0 && (
        <>
          <div className={styles.rows}>
            {assignments.map((assignment) => (
              <AssignmentRow assignment={assignment} key={assignment.id} />
            ))}
          </div>
          {hasMore && (
            <div className={styles.loadMore}>
              <Button
                disabled={loadingMore}
                onClick={onLoadMore}
                variant="secondary"
              >
                {loadingMore && (
                  <LoaderCircle className={styles.spinner} size={16} />
                )}
                {loadingMore ? 'Загружаем' : 'Загрузить ещё'}
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  )
}

function SectionHeader({
  title,
  description,
  count,
}: {
  title: string
  description: string
  count?: number
}) {
  return (
    <header className={styles.sectionHeader}>
      <div>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
      {count !== undefined && <span>{count}</span>}
    </header>
  )
}

function PanelState({
  icon: Icon,
  title,
  description,
  onRetry,
}: {
  icon: typeof UsersRound
  title: string
  description: string
  onRetry?: () => void
}) {
  return (
    <div className={styles.panelState} role={onRetry ? 'alert' : undefined}>
      <Icon size={22} />
      <h3>{title}</h3>
      <p>{description}</p>
      {onRetry && (
        <Button onClick={onRetry} variant="secondary">
          <RefreshCw size={16} />
          Повторить
        </Button>
      )}
    </div>
  )
}

function PanelSkeleton({ rows }: { rows: number }) {
  return (
    <div className={styles.panelSkeleton} aria-busy="true">
      {Array.from({ length: rows }, (_, index) => (
        <span key={index} />
      ))}
    </div>
  )
}

function TeamPageSkeleton() {
  return (
    <div className={styles.pageSkeleton} aria-busy="true">
      <span />
      <div />
      <div />
    </div>
  )
}

function isTeamTab(value: string | null): value is TeamTab {
  return (
    value === 'overview' ||
    value === 'members' ||
    value === 'assignments' ||
    value === 'applications'
  )
}

function formatMemberCount(count: number) {
  const mod10 = count % 10
  const mod100 = count % 100
  const word =
    mod10 === 1 && mod100 !== 11
      ? 'участник'
      : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)
        ? 'участника'
        : 'участников'

  return `${count} ${word}`
}
