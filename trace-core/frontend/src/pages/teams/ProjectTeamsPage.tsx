import { AlertCircle, ArrowLeft, LoaderCircle, UsersRound } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { useProject } from '../../entities/project/api/useProjectCatalog'
import { useProjectTeams } from '../../entities/team/api/useProjectTeams'
import { TeamRow } from '../../entities/team/ui/TeamRow'
import { getProjectDetailDemoData } from '../projects/project-detail-demo-data'
import styles from './ProjectTeamsPage.module.css'

export function ProjectTeamsPage() {
  const { projectId = '' } = useParams()
  const demo = import.meta.env.DEV
    ? getProjectDetailDemoData(projectId)
    : undefined
  const projectQuery = useProject(projectId, !demo)
  const teamsQuery = useProjectTeams(projectId, !demo)
  const project = demo?.project ?? projectQuery.data
  const teams =
    demo?.teams ?? teamsQuery.data?.pages.flatMap(({ content }) => content)

  if (!demo && (projectQuery.isPending || teamsQuery.isPending)) {
    return (
      <div className={styles.state} aria-live="polite">
        <LoaderCircle className={styles.spinner} size={20} />
        Загружаем команды
      </div>
    )
  }

  if (!project || (!demo && (projectQuery.isError || teamsQuery.isError))) {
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
      <Link className={styles.backLink} to={`/projects/${project.id}`}>
        <ArrowLeft size={15} />К проекту
      </Link>

      <header className={styles.header}>
        <div>
          <h1>Команды</h1>
          <p>{project.name}</p>
        </div>
        <span>{teams?.length ?? 0}</span>
      </header>

      {teams?.length ? (
        <div className={styles.list}>
          {teams.map((team) => (
            <TeamRow
              key={team.id}
              team={team}
              to={`/projects/${project.id}/teams/${team.id}`}
            />
          ))}
        </div>
      ) : (
        <section className={styles.empty}>
          <UsersRound size={22} />
          <h2>Команд пока нет</h2>
          <p>Они появятся здесь после создания</p>
        </section>
      )}
    </div>
  )
}
