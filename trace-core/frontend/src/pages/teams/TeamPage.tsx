import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  ArrowRight,
  CalendarDays,
  FolderKanban,
  ListTodo,
  LoaderCircle,
  LogOut,
  Megaphone,
  Pencil,
  RefreshCw,
  Trash2,
  UserPlus,
  UsersRound,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { useTeamAnnouncements } from '../../entities/announcement/api/useTeamAnnouncements'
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
  deleteTeam,
  leaveTeam,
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
import { canManageOwnedResource } from '../../entities/user/model/user'
import { TeamAnnouncementsPanel } from '../../features/announcement/ui/TeamAnnouncementsPanel'
import { IncomingApplicationsPanel } from '../../features/team-application/ui/IncomingApplicationsPanel'
import { TeamApplicationPanel } from '../../features/team-application/ui/TeamApplicationPanel'
import { TeamEditorForm } from '../../features/team-management/ui/TeamEditorForm'
import { TeamMembersPanel } from '../../features/team-management/ui/TeamMembersPanel'
import { cn } from '../../shared/lib/cn'
import { useRealtimeEvent } from '../../shared/realtime/model/realtime-store'
import { useRealtimeAttention } from '../../shared/realtime/model/useRealtimeAttention'
import styles from './TeamPage.module.css'

type TeamTab =
  'overview' | 'announcements' | 'members' | 'assignments' | 'applications'

const dateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

const tabs: { id: TeamTab; label: string }[] = [
  { id: 'overview', label: 'Обзор' },
  { id: 'announcements', label: 'Объявления' },
  { id: 'members', label: 'Участники' },
  { id: 'assignments', label: 'Назначенные задания' },
  { id: 'applications', label: 'Заявки' },
]

export function TeamBreadcrumb() {
  const { teamId = '' } = useParams()
  const teamQuery = useTeam(teamId)

  return teamQuery.data?.name ?? 'Команда'
}

export function TeamPage() {
  const { projectId = '', teamId = '' } = useParams()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const requestedTab = searchParams.get('tab')
  const requestedActiveTab = isTeamTab(requestedTab) ? requestedTab : 'overview'
  const [editingTeamId, setEditingTeamId] = useState<string | null>(null)
  const [teamPreview, setTeamPreview] = useState<UpsertTeamPayload>()
  const [confirmLeave, setConfirmLeave] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const editing = editingTeamId === teamId
  const teamQuery = useTeam(teamId)
  const projectQuery = useProject(projectId)
  const currentUserQuery = useCurrentUser()
  const membersQuery = useTeamMembers(teamId, teamQuery.isSuccess)
  const team = teamQuery.data
  const project = projectQuery.data
  const members = membersQuery.data
  const isManager = currentUserQuery.data?.id === project?.manager.id
  const canManage = canManageOwnedResource(
    currentUserQuery.data,
    project?.manager.id,
  )
  const currentMembership = members?.find(
    ({ id }) => id === currentUserQuery.data?.id,
  )
  const isMember = Boolean(currentMembership)
  const isCaptain = currentMembership?.membershipRole === 'CAPTAIN'
  const canViewAssignments = canManage || isMember
  const canViewAnnouncements = canManage || isMember
  const canManageApplications = canManage || isCaptain
  const activeTab =
    (requestedActiveTab === 'applications' && !canManageApplications) ||
    (requestedActiveTab === 'assignments' && !canViewAssignments) ||
    (requestedActiveTab === 'announcements' && !canViewAnnouncements)
      ? 'overview'
      : requestedActiveTab
  const assignmentsQuery = useTeamAssignments(
    teamId,
    teamQuery.isSuccess &&
      ((activeTab === 'assignments' && canViewAssignments) ||
        (activeTab === 'announcements' && canViewAnnouncements) ||
        (editing && canManage)),
  )
  const assignments = assignmentsQuery.data?.pages.flatMap(
    ({ content }) => content,
  )
  const hasAssignments = Boolean(assignments?.length)
  const announcementsQuery = useTeamAnnouncements(
    teamId,
    teamQuery.isSuccess && canViewAnnouncements,
  )
  const announcements = announcementsQuery.data?.pages.flatMap(
    ({ content }) => content,
  )
  const latestAnnouncement = announcements?.[0]
  const pendingApplicationsQuery = usePendingTeamApplications(
    teamId,
    canManageApplications,
  )
  const pendingApplicationCount =
    pendingApplicationsQuery.data?.content.length ?? 0
  const editable = project?.status === 'DRAFT' || project?.status === 'ACTIVE'
  const applicationsQuery = useCurrentUserApplications(
    Boolean(currentUserQuery.data) && !canManage && !isMember,
  )
  const latestApplication = applicationsQuery.data?.content.find(
    ({ team: applicationTeam }) => applicationTeam.id === teamId,
  )
  const applicationSignal = useRealtimeEvent(
    'TEAM_APPLICATIONS_CHANGED',
    (event) =>
      event.scope === 'PROJECT' &&
      event.scopeId === projectId &&
      event.aggregateId === teamId,
  )
  const announcementSignal = useRealtimeEvent(
    'ANNOUNCEMENTS_CHANGED',
    (event) =>
      event.scope === 'PROJECT' &&
      event.scopeId === projectId &&
      (event.aggregateId === teamId ||
        Boolean(
          assignments?.some(
            (assignment) => assignment.task.id === event.aggregateId,
          ),
        )),
  )
  const membersSignal = useRealtimeEvent(
    'TEAM_MEMBERS_CHANGED',
    (event) =>
      event.scope === 'PROJECT' &&
      event.scopeId === projectId &&
      event.aggregateId === teamId,
  )
  const assignmentSignal = useRealtimeEvent(
    'ASSIGNMENT_CHANGED',
    (event) => event.scope === 'PROJECT' && event.scopeId === projectId,
  )
  const applicationsAttention = useRealtimeAttention(applicationSignal)
  const announcementsAttention = useRealtimeAttention(announcementSignal)
  const membersAttention = useRealtimeAttention(membersSignal)
  const assignmentsAttention = useRealtimeAttention(assignmentSignal)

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

  const leaveMutation = useMutation({
    mutationFn: () => leaveTeam(teamId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: teamKeys.currentUser(),
      })
      void queryClient.invalidateQueries({
        queryKey: teamKeys.members(teamId),
      })
      navigate('/projects/' + projectId + '/teams')
    },
  })

  const deleteMutation = useMutation({
    mutationFn: () => deleteTeam(teamId),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: teamKeys.detail(teamId) })
      void queryClient.invalidateQueries({
        queryKey: teamKeys.project(projectId),
      })
      void queryClient.invalidateQueries({
        queryKey: teamKeys.currentUser(),
      })
      void queryClient.invalidateQueries({
        queryKey: teamKeys.managed(),
      })
      navigate('/projects/' + projectId + '/teams', { replace: true })
    },
  })

  const saveTeam = (payload: UpsertTeamPayload) => {
    updateMutation.mutate(payload)
  }

  const changeRecruitment = () => {
    if (!team) return
    const open = !team.recruitmentOpen
    recruitmentMutation.mutate(open)
  }

  if (teamQuery.isPending || projectQuery.isPending) {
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
      <header className={styles.hero}>
        <div className={styles.heroTop}>
          <div className={styles.heroMeta}>
            <TeamRecruitmentBadge open={team.recruitmentOpen} />
            <span className={styles.createdAt}>
              <CalendarDays size={14} />
              Создана {dateFormatter.format(new Date(team.createdAt))}
            </span>
          </div>
          <div className={styles.heroActions}>
            {isMember && editable && (
              <Button
                disabled={leaveMutation.isPending}
                onClick={() => {
                  if (!confirmLeave) {
                    setConfirmLeave(true)
                    return
                  }
                  leaveMutation.mutate()
                }}
                variant={confirmLeave ? 'danger' : 'secondary'}
              >
                <LogOut size={16} />
                {leaveMutation.isPending
                  ? 'Выходим'
                  : confirmLeave
                    ? 'Подтвердить выход'
                    : 'Выйти из команды'}
              </Button>
            )}
            {canManage && editable && (
              <Button
                onClick={() => {
                  if (editing) {
                    setEditingTeamId(null)
                    setTeamPreview(undefined)
                    setConfirmDelete(false)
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
        </div>
        <h1>{displayedName}</h1>
        <p>{displayedDescription}</p>
      </header>

      {editing && (
        <div className={styles.managementPanel}>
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
                setConfirmDelete(false)
              }}
              onChange={setTeamPreview}
              onSubmit={saveTeam}
            />
          </section>

          <DeleteTeamPanel
            checking={assignmentsQuery.isPending}
            confirming={confirmDelete}
            deleting={deleteMutation.isPending}
            failed={assignmentsQuery.isError}
            hasAssignments={hasAssignments}
            onCancel={() => setConfirmDelete(false)}
            onConfirm={() => deleteMutation.mutate()}
            onSelect={() => setConfirmDelete(true)}
          />
        </div>
      )}

      <nav className={styles.tabs} aria-label="Разделы команды">
        {tabs
          .filter(
            (tab) =>
              (tab.id !== 'applications' || canManageApplications) &&
              (tab.id !== 'assignments' || canViewAssignments) &&
              (tab.id !== 'announcements' || canViewAnnouncements),
          )
          .map((tab) => (
            <Link
              aria-current={activeTab === tab.id ? 'page' : undefined}
              className={cn(
                styles.tab,
                activeTab === tab.id && styles.activeTab,
                tab.id === 'applications' &&
                  applicationsAttention &&
                  styles.realtimeAttention,
                tab.id === 'announcements' &&
                  announcementsAttention &&
                  styles.realtimeAttention,
                tab.id === 'members' &&
                  membersAttention &&
                  styles.realtimeAttention,
                tab.id === 'assignments' &&
                  assignmentsAttention &&
                  styles.realtimeAttention,
              )}
              key={tab.id}
              to={tab.id === 'overview' ? '.' : `?tab=${tab.id}`}
            >
              {tab.label}
              {tab.id === 'members' && members && <span>{members.length}</span>}
              {tab.id === 'applications' && pendingApplicationCount > 0 && (
                <span aria-live="polite" className={styles.notificationCount}>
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
            {latestAnnouncement && canViewAnnouncements && (
              <Link
                className={styles.announcementPreview}
                data-realtime={announcementsAttention || undefined}
                to="?tab=announcements"
              >
                <span className={styles.announcementPreviewIcon}>
                  <Megaphone size={17} />
                </span>
                <span>
                  <small>Последнее объявление</small>
                  <strong>{latestAnnouncement.title}</strong>
                  <p>{latestAnnouncement.content}</p>
                </span>
                <span className={styles.announcementPreviewMeta}>
                  {latestAnnouncement.author.displayName}
                  <ArrowRight size={16} />
                </span>
              </Link>
            )}
            <TeamOverview
              canManage={canManage && editable}
              memberCount={members?.length}
              membersPending={membersQuery.isPending}
              projectId={project.id}
              projectName={project.name}
              recruitmentOpen={team.recruitmentOpen}
              recruitmentPending={recruitmentMutation.isPending}
              onRecruitmentChange={changeRecruitment}
            />
            {!canManage && !isMember && (
              <TeamApplicationPanel
                application={latestApplication}
                enabled={project.status === 'ACTIVE' && team.recruitmentOpen}
                loading={applicationsQuery.isPending}
                recruitmentOpen={team.recruitmentOpen}
                teamId={team.id}
              />
            )}
          </div>
        )}

        {activeTab === 'members' && (
          <TeamMembersPanel
            canKick={canManage || isCaptain}
            currentUserId={currentUserQuery.data?.id}
            editable={editable}
            failed={membersQuery.isError}
            manager={canManage}
            members={members}
            pending={membersQuery.isPending}
            projectId={project.id}
            teamId={team.id}
            onRetry={() => void membersQuery.refetch()}
          />
        )}

        {activeTab === 'announcements' && canViewAnnouncements && (
          <TeamAnnouncementsPanel
            announcements={announcements}
            assignments={assignments}
            canPublish={(isManager || isCaptain) && project.status === 'ACTIVE'}
            failed={announcementsQuery.isError}
            hasMore={Boolean(announcementsQuery.hasNextPage)}
            loadingMore={announcementsQuery.isFetchingNextPage}
            pending={announcementsQuery.isPending}
            projectId={project.id}
            teamId={team.id}
            onLoadMore={() => void announcementsQuery.fetchNextPage()}
            onRetry={() => void announcementsQuery.refetch()}
          />
        )}

        {activeTab === 'assignments' && canViewAssignments && (
          <AssignmentsPanel
            assignments={assignments}
            failed={assignmentsQuery.isError}
            hasMore={Boolean(assignmentsQuery.hasNextPage)}
            loadingMore={assignmentsQuery.isFetchingNextPage}
            pending={assignmentsQuery.isPending}
            onLoadMore={() => void assignmentsQuery.fetchNextPage()}
            onRetry={() => void assignmentsQuery.refetch()}
          />
        )}

        {activeTab === 'applications' && canManageApplications && (
          <IncomingApplicationsPanel
            readOnly={!isManager && !isCaptain}
            scope={{ type: 'team', id: team.id }}
          />
        )}
      </main>
    </div>
  )
}

function DeleteTeamPanel({
  checking,
  confirming,
  deleting,
  failed,
  hasAssignments,
  onCancel,
  onConfirm,
  onSelect,
}: {
  checking: boolean
  confirming: boolean
  deleting: boolean
  failed: boolean
  hasAssignments: boolean
  onCancel: () => void
  onConfirm: () => void
  onSelect: () => void
}) {
  const blocked = checking || failed || hasAssignments

  return (
    <section className={styles.dangerPanel}>
      <div className={styles.dangerHeading}>
        <Trash2 size={18} />
        <div>
          <strong>Удаление команды</strong>
          <p>
            {checking
              ? 'Проверяем, есть ли у команды назначения'
              : failed
                ? 'Не удалось проверить назначения. Обновите страницу и повторите попытку'
                : hasAssignments
                  ? 'Сначала отзовите все назначения этой команды'
                  : 'Участники и заявки команды будут удалены без возможности восстановления'}
          </p>
        </div>
      </div>

      {confirming && !blocked ? (
        <div className={styles.deleteConfirmation} role="alert">
          <p>Удалить команду без возможности восстановления?</p>
          <div>
            <Button
              disabled={deleting}
              onClick={onCancel}
              size="small"
              variant="ghost"
            >
              Отмена
            </Button>
            <Button
              disabled={deleting}
              onClick={onConfirm}
              size="small"
              variant="danger"
            >
              {deleting && (
                <LoaderCircle className={styles.spinner} size={14} />
              )}
              {deleting ? 'Удаляем' : 'Удалить команду'}
            </Button>
          </div>
        </div>
      ) : (
        <Button
          disabled={blocked}
          onClick={onSelect}
          size="small"
          variant="danger"
        >
          <Trash2 size={15} />
          Удалить команду
        </Button>
      )}
    </section>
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
    value === 'announcements' ||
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
