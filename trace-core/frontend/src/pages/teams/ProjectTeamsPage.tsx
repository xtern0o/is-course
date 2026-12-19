import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  LoaderCircle,
  Plus,
  RefreshCw,
  UsersRound,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import {
  SectionTabs,
  type SectionTabItem,
} from '../../components/navigation/SectionTabs'
import { Button } from '../../components/ui/Button'
import { useProject } from '../../entities/project/api/useProjectCatalog'
import {
  formatPendingApplicationCount,
  usePendingProjectApplications,
} from '../../entities/team-application/api/useCurrentUserApplications'
import {
  createTeam,
  type UpsertTeamPayload,
} from '../../entities/team/api/team-api'
import {
  teamKeys,
  useProjectTeams,
} from '../../entities/team/api/useProjectTeams'
import { TeamRow } from '../../entities/team/ui/TeamRow'
import { useCurrentUser } from '../../entities/user/api/useCurrentUser'
import { canManageOwnedResource } from '../../entities/user/model/user'
import { IncomingApplicationsPanel } from '../../features/team-application/ui/IncomingApplicationsPanel'
import { TeamEditorForm } from '../../features/team-management/ui/TeamEditorForm'
import styles from './ProjectTeamsPage.module.css'

type ProjectTeamsView = 'teams' | 'applications'

export function ProjectTeamsPage() {
  const { projectId = '' } = useParams()
  const queryClient = useQueryClient()
  const [creating, setCreating] = useState(false)
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedView = searchParams.get('view')

  const projectQuery = useProject(projectId)
  const currentUserQuery = useCurrentUser()
  const project = projectQuery.data
  const isManager = currentUserQuery.data?.id === project?.manager.id
  const canManage = canManageOwnedResource(
    currentUserQuery.data,
    project?.manager.id,
  )
  const activeView: ProjectTeamsView =
    requestedView === 'applications' && canManage ? 'applications' : 'teams'
  const teamsQuery = useProjectTeams(
    projectId,
    requestedView !== 'applications' ||
      (projectQuery.isSuccess && currentUserQuery.isSuccess && !canManage),
  )
  const pendingApplicationsQuery = usePendingProjectApplications(
    projectId,
    canManage,
  )
  const teams = teamsQuery.data?.pages.flatMap(({ content }) => content)
  const pendingApplicationCount =
    pendingApplicationsQuery.data?.content.length ?? 0
  const editable = project?.status === 'DRAFT' || project?.status === 'ACTIVE'
  const tabs = useMemo<SectionTabItem<ProjectTeamsView>[]>(
    () => [
      { id: 'teams', label: 'Команды' },
      ...(canManage
        ? [
            {
              id: 'applications' as const,
              label: 'Заявки',
              badge:
                pendingApplicationCount > 0
                  ? formatPendingApplicationCount(
                      pendingApplicationCount,
                      pendingApplicationsQuery.data?.last ?? true,
                    )
                  : undefined,
            },
          ]
        : []),
    ],
    [canManage, pendingApplicationCount, pendingApplicationsQuery.data?.last],
  )

  const createMutation = useMutation({
    mutationFn: (payload: UpsertTeamPayload) => createTeam(projectId, payload),
    onSuccess: (team) => {
      setCreating(false)
      void queryClient.invalidateQueries({
        queryKey: teamKeys.project(projectId),
      })
      queryClient.setQueryData(teamKeys.detail(team.id), team)
    },
  })

  const create = (payload: UpsertTeamPayload) => {
    createMutation.mutate(payload)
  }

  if (projectQuery.isPending) {
    return (
      <div className={styles.state} aria-live="polite">
        <LoaderCircle className={styles.spinner} size={20} />
        Загружаем проект
      </div>
    )
  }

  if (!project || projectQuery.isError) {
    return (
      <section className={styles.state} role="alert">
        <AlertCircle size={22} />
        <h1>Не удалось открыть команды</h1>
        <p>Проект не найден или данные временно недоступны</p>
        <Button asChild variant="secondary">
          <Link to={`/projects/${projectId}`}>Вернуться к проекту</Link>
        </Button>
      </section>
    )
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1>Команды</h1>
          <p>
            Рабочие группы проекта <strong>{project.name}</strong>
          </p>
        </div>
        <div className={styles.headerActions}>
          {activeView === 'teams' && teams && <span>{teams.length}</span>}
          {activeView === 'teams' && canManage && editable && (
            <Button
              onClick={() => setCreating((current) => !current)}
              variant={creating ? 'ghost' : 'primary'}
            >
              {creating ? <X size={16} /> : <Plus size={16} />}
              {creating ? 'Закрыть' : 'Создать команду'}
            </Button>
          )}
        </div>
      </header>

      <SectionTabs
        activeId={activeView}
        ariaLabel="Разделы команд проекта"
        items={tabs}
        onChange={(view) => {
          setCreating(false)
          setSearchParams(view === 'applications' ? { view } : {})
        }}
      />

      <div className={styles.viewContent} key={activeView}>
        {activeView === 'teams' && (
          <>
            {creating && (
              <section className={styles.createPanel}>
                <div className={styles.createHeading}>
                  <span>Новая команда</span>
                  <p>Название и описание можно будет изменить позже</p>
                </div>
                <TeamEditorForm
                  pending={createMutation.isPending}
                  submitLabel="Создать команду"
                  onCancel={() => setCreating(false)}
                  onSubmit={create}
                />
              </section>
            )}

            {teamsQuery.isPending && <TeamsListSkeleton />}

            {teamsQuery.isError && !teams?.length && (
              <section className={styles.empty} role="alert">
                <AlertCircle size={22} />
                <h2>Не удалось загрузить команды</h2>
                <p>Повторите запрос через несколько секунд</p>
                <Button
                  variant="secondary"
                  onClick={() => void teamsQuery.refetch()}
                >
                  <RefreshCw size={16} />
                  Повторить
                </Button>
              </section>
            )}

            {teams && teams.length > 0 && (
              <section className={styles.results}>
                <div className={styles.resultsHeader}>
                  <p>Загружено команд: {teams.length}</p>
                </div>
                <div className={styles.list}>
                  {teams.map((team) => (
                    <TeamRow
                      key={team.id}
                      team={team}
                      to={`/projects/${project.id}/teams/${team.id}`}
                    />
                  ))}
                </div>
                {teamsQuery.hasNextPage && (
                  <div className={styles.listFooter}>
                    <Button
                      disabled={teamsQuery.isFetchingNextPage}
                      onClick={() => void teamsQuery.fetchNextPage()}
                      variant="secondary"
                    >
                      {teamsQuery.isFetchingNextPage && (
                        <LoaderCircle className={styles.spinner} size={16} />
                      )}
                      {teamsQuery.isFetchingNextPage
                        ? 'Загружаем'
                        : 'Загрузить ещё'}
                    </Button>
                  </div>
                )}
              </section>
            )}

            {teams && teams.length === 0 && !teamsQuery.isPending && (
              <section className={styles.empty}>
                <UsersRound size={22} />
                <h2>Команд пока нет</h2>
                <p>Они появятся здесь после создания</p>
              </section>
            )}
          </>
        )}

        {activeView === 'applications' && canManage && (
          <IncomingApplicationsPanel
            readOnly={!isManager}
            scope={{ type: 'project', id: project.id }}
          />
        )}
      </div>
    </div>
  )
}

function TeamsListSkeleton() {
  return (
    <div
      className={styles.skeletonList}
      aria-busy="true"
      aria-label="Загрузка команд"
    >
      {Array.from({ length: 5 }, (_, index) => (
        <div className={styles.skeletonRow} key={index}>
          <span />
          <div>
            <span />
            <span />
          </div>
        </div>
      ))}
    </div>
  )
}
