import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  LoaderCircle,
} from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { useTeam } from '../../entities/team/api/useProjectTeams'
import type { Team } from '../../entities/team/model/team'
import { TeamRecruitmentBadge } from '../../entities/team/ui/TeamRecruitmentBadge'
import { getProjectDetailDemoData } from '../projects/project-detail-demo-data'
import styles from './TeamPage.module.css'

const dateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

export function TeamBreadcrumb() {
  const { projectId = '', teamId = '' } = useParams()
  const demoTeam = import.meta.env.DEV
    ? getDemoTeam(projectId, teamId)
    : undefined
  const teamQuery = useTeam(teamId, !demoTeam)

  return demoTeam?.name ?? teamQuery.data?.name ?? 'Команда'
}

export function TeamPage() {
  const { projectId = '', teamId = '' } = useParams()
  const demoTeam = import.meta.env.DEV
    ? getDemoTeam(projectId, teamId)
    : undefined
  const teamQuery = useTeam(teamId, !demoTeam)
  const team = demoTeam ?? teamQuery.data

  if (!demoTeam && teamQuery.isPending) {
    return (
      <div className={styles.state} aria-live="polite">
        <LoaderCircle className={styles.spinner} size={20} />
        Загружаем команду
      </div>
    )
  }

  if (!team) {
    return (
      <section className={styles.state} role="alert">
        <AlertCircle size={22} />
        <h1>Не удалось открыть команду</h1>
        <p>Команда не найдена или у вас нет доступа</p>
        <Button asChild variant="secondary">
          <Link to={`/projects/${projectId}/teams`}>Вернуться к командам</Link>
        </Button>
      </section>
    )
  }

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
          <TeamRecruitmentBadge open={team.recruitmentOpen} />
          <span className={styles.createdAt}>
            <CalendarDays size={14} />
            Создана {dateFormatter.format(new Date(team.createdAt))}
          </span>
        </div>
        <h1>{team.name}</h1>
        <p>{team.description || 'Описание команды пока не добавлено'}</p>
      </header>
    </div>
  )
}

function getDemoTeam(projectId: string, teamId: string): Team | undefined {
  const project = getProjectDetailDemoData(projectId)
  if (!project) return undefined

  const team = project.teams.find(({ id }) => id === teamId)

  return team
    ? {
        ...team,
        createdAt: project.project.createdAt,
      }
    : undefined
}
