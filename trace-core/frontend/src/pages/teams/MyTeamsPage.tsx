import { useQueries, type UseQueryResult } from '@tanstack/react-query'
import {
  AlertCircle,
  FolderKanban,
  LoaderCircle,
  RefreshCw,
  UsersRound,
} from 'lucide-react'
import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { getProject } from '../../entities/project/api/project-api'
import { projectKeys } from '../../entities/project/api/useProjectCatalog'
import { getTeamMembers } from '../../entities/team/api/team-api'
import {
  teamKeys,
  useCurrentUserTeams,
} from '../../entities/team/api/useProjectTeams'
import type { TeamSummary } from '../../entities/team/model/team'
import { TeamRow } from '../../entities/team/ui/TeamRow'
import type { UserSummary } from '../../entities/user/model/user'
import { UserSummaryRow } from '../../entities/user/ui/UserSummaryRow'
import { cn } from '../../shared/lib/cn'
import styles from './MyTeamsPage.module.css'

type MyTeamsView = 'teams' | 'members'

export function MyTeamsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const view: MyTeamsView =
    searchParams.get('view') === 'members' ? 'members' : 'teams'
  const teamsQuery = useCurrentUserTeams()
  const teams = useMemo(
    () => teamsQuery.data?.pages.flatMap(({ content }) => content) ?? [],
    [teamsQuery.data?.pages],
  )
  const projectIds = useMemo(
    () => [...new Set(teams.map(({ projectId }) => projectId))],
    [teams],
  )
  const projectQueries = useQueries({
    queries: projectIds.map((projectId) => ({
      queryKey: projectKeys.detail(projectId),
      queryFn: () => getProject(projectId),
    })),
  })
  const memberQueries = useQueries({
    queries: teams.map((team) => ({
      queryKey: teamKeys.members(team.id),
      queryFn: () => getTeamMembers(team.id),
      enabled: view === 'members',
    })),
  })
  const projectNames = new Map(
    projectIds.map((projectId, index) => [
      projectId,
      projectQueries[index].data?.name,
    ]),
  )
  const groups = groupTeams(teams, projectNames)

  const changeView = (nextView: MyTeamsView) => {
    setSearchParams(nextView === 'teams' ? {} : { view: nextView })
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1>Мои команды</h1>
          <p>Команды, в которых вы участвуете, и их состав</p>
        </div>
        {!teamsQuery.isPending && <span>{teams.length}</span>}
      </header>

      <nav className={styles.tabs} aria-label="Разделы моих команд">
        <button
          aria-current={view === 'teams' ? 'page' : undefined}
          className={cn(styles.tab, view === 'teams' && styles.activeTab)}
          onClick={() => changeView('teams')}
          type="button"
        >
          <FolderKanban size={16} />
          Команды по проектам
        </button>
        <button
          aria-current={view === 'members' ? 'page' : undefined}
          className={cn(styles.tab, view === 'members' && styles.activeTab)}
          onClick={() => changeView('members')}
          type="button"
        >
          <UsersRound size={16} />
          Участники
        </button>
      </nav>

      {teamsQuery.isPending && <TeamsSkeleton />}

      {teamsQuery.isError && (
        <PageState
          description="Повторите запрос через несколько секунд"
          title="Не удалось загрузить команды"
          onRetry={() => void teamsQuery.refetch()}
        />
      )}

      {!teamsQuery.isPending && !teamsQuery.isError && teams.length === 0 && (
        <PageState
          description="Присоединиться к команде можно со страницы активного проекта"
          title="Вы пока не состоите в командах"
        />
      )}

      {teams.length > 0 && (
        <main className={styles.content} key={view}>
          {view === 'teams' ? (
            <TeamsByProject groups={groups} />
          ) : (
            <TeamMembers
              memberQueries={memberQueries}
              projectNames={projectNames}
              teams={teams}
            />
          )}
        </main>
      )}

      {teamsQuery.hasNextPage && (
        <div className={styles.loadMore}>
          <Button
            disabled={teamsQuery.isFetchingNextPage}
            onClick={() => void teamsQuery.fetchNextPage()}
            variant="secondary"
          >
            {teamsQuery.isFetchingNextPage && (
              <LoaderCircle className={styles.spinner} size={16} />
            )}
            {teamsQuery.isFetchingNextPage ? 'Загружаем' : 'Загрузить ещё'}
          </Button>
        </div>
      )}
    </div>
  )
}

function TeamsByProject({ groups }: { groups: TeamGroup[] }) {
  return (
    <div className={styles.groups}>
      {groups.map((group) => (
        <section className={styles.group} key={group.projectId}>
          <header className={styles.groupHeader}>
            <div>
              <span>Проект</span>
              <Link to={`/projects/${group.projectId}`}>
                {group.projectName}
              </Link>
            </div>
            <span>{group.teams.length}</span>
          </header>
          <div className={styles.rows}>
            {group.teams.map((team) => (
              <TeamRow
                key={team.id}
                team={team}
                to={`/projects/${team.projectId}/teams/${team.id}`}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

function TeamMembers({
  teams,
  projectNames,
  memberQueries,
}: {
  teams: TeamSummary[]
  projectNames: Map<string, string | undefined>
  memberQueries: UseQueryResult<UserSummary[], Error>[]
}) {
  return (
    <div className={styles.memberGroups}>
      {teams.map((team, index) => {
        const membersQuery = memberQueries[index]
        const members = membersQuery.data

        return (
          <section className={styles.memberGroup} key={team.id}>
            <header className={styles.memberHeader}>
              <div>
                <Link to={`/projects/${team.projectId}/teams/${team.id}`}>
                  {team.name}
                </Link>
                <span>
                  {projectNames.get(team.projectId) ?? 'Загружаем проект'}
                </span>
              </div>
              {members && <span>{members.length}</span>}
            </header>

            {membersQuery.isPending && (
              <div className={styles.inlineState}>
                <LoaderCircle className={styles.spinner} size={17} />
                Загружаем состав
              </div>
            )}
            {membersQuery.isError && (
              <div className={styles.inlineState}>
                <AlertCircle size={17} />
                Состав недоступен
              </div>
            )}
            {members?.length === 0 && (
              <div className={styles.inlineState}>
                В команде пока никого нет
              </div>
            )}
            {members && members.length > 0 && (
              <div className={styles.memberRows}>
                {members.map((member) => (
                  <UserSummaryRow key={member.id} user={member} />
                ))}
              </div>
            )}
          </section>
        )
      })}
    </div>
  )
}

function PageState({
  title,
  description,
  onRetry,
}: {
  title: string
  description: string
  onRetry?: () => void
}) {
  return (
    <section className={styles.state} role={onRetry ? 'alert' : undefined}>
      {onRetry ? <AlertCircle size={22} /> : <UsersRound size={22} />}
      <h2>{title}</h2>
      <p>{description}</p>
      {onRetry && (
        <Button onClick={onRetry} variant="secondary">
          <RefreshCw size={16} />
          Повторить
        </Button>
      )}
    </section>
  )
}

function TeamsSkeleton() {
  return (
    <div className={styles.skeleton} aria-busy="true">
      <span />
      <span />
      <span />
    </div>
  )
}

interface TeamGroup {
  projectId: string
  projectName: string
  teams: TeamSummary[]
}

function groupTeams(
  teams: TeamSummary[],
  projectNames: Map<string, string | undefined>,
) {
  const groups = new Map<string, TeamGroup>()

  teams.forEach((team) => {
    const current = groups.get(team.projectId)
    if (current) {
      current.teams.push(team)
      return
    }

    groups.set(team.projectId, {
      projectId: team.projectId,
      projectName: projectNames.get(team.projectId) ?? 'Загружаем проект',
      teams: [team],
    })
  })

  return [...groups.values()]
}
