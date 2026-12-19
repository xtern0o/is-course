import { AlertCircle, Inbox, LoaderCircle } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { useProject } from '../../entities/project/api/useProjectCatalog'
import {
  formatPendingApplicationCount,
  usePendingProjectApplications,
} from '../../entities/team-application/api/useCurrentUserApplications'
import { useCurrentUser } from '../../entities/user/api/useCurrentUser'
import { canManageOwnedResource } from '../../entities/user/model/user'
import { IncomingApplicationsPanel } from '../../features/team-application/ui/IncomingApplicationsPanel'
import styles from './ProjectApplicationsPage.module.css'

export function ProjectApplicationsPage() {
  const { projectId = '' } = useParams()
  const projectQuery = useProject(projectId)
  const currentUserQuery = useCurrentUser()
  const project = projectQuery.data
  const isManager = currentUserQuery.data?.id === project?.manager.id
  const canManage = canManageOwnedResource(
    currentUserQuery.data,
    project?.manager.id,
  )
  const pendingQuery = usePendingProjectApplications(projectId, canManage)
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

  if (!canManage) {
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
      <header className={styles.header}>
        <div>
          <span className={styles.eyebrow}>Управление набором</span>
          <h1>Входящие заявки</h1>
          <p>
            Все кандидаты в команды проекта <strong>{project.name}</strong>
          </p>
        </div>
        {pendingQuery.data && (
          <div className={styles.summary}>
            <Inbox size={18} />
            <span>
              <strong>
                {formatPendingApplicationCount(
                  pendingCount,
                  pendingQuery.data.last,
                )}
              </strong>
              <small>
                {pendingCount === 1 ? 'ожидает решения' : 'ожидают решения'}
              </small>
            </span>
          </div>
        )}
      </header>

      <IncomingApplicationsPanel
        readOnly={!isManager}
        scope={{ type: 'project', id: project.id }}
        showHeader={false}
      />
    </div>
  )
}
