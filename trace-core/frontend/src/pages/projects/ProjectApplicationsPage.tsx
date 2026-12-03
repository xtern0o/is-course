import { AlertCircle, ArrowLeft, Inbox, LoaderCircle } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { useProject } from '../../entities/project/api/useProjectCatalog'
import {
  formatPendingApplicationCount,
  usePendingProjectApplications,
} from '../../entities/team-application/api/useCurrentUserApplications'
import { useCurrentUser } from '../../entities/user/api/useCurrentUser'
import { IncomingApplicationsPanel } from '../../features/team-application/ui/IncomingApplicationsPanel'
import styles from './ProjectApplicationsPage.module.css'

export function ProjectApplicationsPage() {
  const { projectId = '' } = useParams()
  const projectQuery = useProject(projectId)
  const currentUserQuery = useCurrentUser()
  const project = projectQuery.data
  const isManager =
    Boolean(project) && currentUserQuery.data?.id === project?.manager.id
  const pendingQuery = usePendingProjectApplications(projectId, isManager)
  const pendingCount = pendingQuery.data?.content.length ?? 0

  if (projectQuery.isPending || currentUserQuery.isPending) {
    return (
      <div className={styles.loading} aria-busy="true">
        <LoaderCircle size={20} />
        Загружаем заявки
      </div>
    )
  }

  if (!project || projectQuery.isError) {
    return (
      <section className={styles.state} role="alert">
        <AlertCircle size={22} />
        <h1>Не удалось открыть заявки</h1>
        <p>Проект не найден или данные временно недоступны</p>
        <Button asChild variant="secondary">
          <Link to="/projects/catalog">Вернуться в каталог</Link>
        </Button>
      </section>
    )
  }

  if (!isManager) {
    return (
      <section className={styles.state}>
        <Inbox size={22} />
        <h1>Заявки доступны управляющему</h1>
        <p>Участники проекта не могут рассматривать чужие заявки</p>
        <Button asChild variant="secondary">
          <Link to={`/projects/${project.id}`}>Вернуться к проекту</Link>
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
          <h1>Заявки проекта</h1>
          <p>
            Кандидаты во все команды проекта <strong>{project.name}</strong>
          </p>
        </div>
        {pendingQuery.data && (
          <span>
            {formatPendingApplicationCount(
              pendingCount,
              pendingQuery.data.last,
            )}{' '}
            ожидают решения
          </span>
        )}
      </header>

      <IncomingApplicationsPanel scope={{ type: 'project', id: project.id }} />
    </div>
  )
}
