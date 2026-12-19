import {
  AlertCircle,
  ListTodo,
  LoaderCircle,
  Plus,
  RefreshCw,
} from 'lucide-react'
import { useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { useProject } from '../../entities/project/api/useProjectCatalog'
import { useProjectTaskList } from '../../entities/task/api/useProjectTasks'
import { TaskRow } from '../../entities/task/ui/TaskRow'
import { useCurrentUser } from '../../entities/user/api/useCurrentUser'
import {
  canManageOwnedResource,
  isResourceOwner,
} from '../../entities/user/model/user'
import styles from './ProjectTasksPage.module.css'

export function ProjectTasksPage() {
  const { projectId = '' } = useParams()
  const projectQuery = useProject(projectId)
  const currentUserQuery = useCurrentUser()
  const project = projectQuery.data
  const canView = canManageOwnedResource(
    currentUserQuery.data,
    project?.manager.id,
  )
  const isManager = isResourceOwner(
    currentUserQuery.data,
    project?.manager.id,
  )
  const tasksQuery = useProjectTaskList(
    projectId,
    projectQuery.isSuccess && canView,
  )
  const tasks = useMemo(
    () => tasksQuery.data?.pages.flatMap(({ content }) => content) ?? [],
    [tasksQuery.data?.pages],
  )
  const editable = project?.status === 'DRAFT' || project?.status === 'ACTIVE'

  if (projectQuery.isPending || currentUserQuery.isPending) {
    return (
      <div className={styles.state} aria-live="polite">
        <LoaderCircle className={styles.spinner} size={20} />
        Загружаем задания
      </div>
    )
  }

  if (!project || projectQuery.isError) {
    return (
      <PageState
        description="Проект не найден или данные временно недоступны"
        title="Не удалось открыть задания"
        to="/projects/catalog"
      />
    )
  }

  if (!canView) {
    return (
      <PageState
        description="Свои назначения можно открыть в разделе «Мои задания»"
        title="Список заданий доступен управляющему"
        to={`/projects/${project.id}`}
      />
    )
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1>Задания</h1>
          <p>
            Задания проекта <strong>{project.name}</strong>
          </p>
        </div>
        <div className={styles.headerActions}>
          {!tasksQuery.isPending && <span>{tasks.length}</span>}
          {isManager && editable && (
            <Button asChild variant="primary">
              <Link to={`/projects/${project.id}/tasks/new`}>
                <Plus size={16} />
                Создать задание
              </Link>
            </Button>
          )}
        </div>
      </header>

      {tasksQuery.isPending && <TaskListSkeleton />}

      {tasksQuery.isError && tasks.length === 0 && (
        <section className={styles.empty} role="alert">
          <AlertCircle size={22} />
          <h2>Не удалось загрузить задания</h2>
          <p>Проверьте соединение и повторите запрос</p>
          <Button onClick={() => void tasksQuery.refetch()} variant="secondary">
            <RefreshCw size={16} />
            Повторить
          </Button>
        </section>
      )}

      {tasks.length > 0 && (
        <section className={styles.results}>
          <div className={styles.resultsHeader}>
            <p>Загружено заданий: {tasks.length}</p>
            <span>Сначала новые</span>
          </div>
          <div className={styles.list}>
            {tasks.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                to={`/projects/${project.id}/tasks/${task.id}`}
              />
            ))}
          </div>
          {tasksQuery.hasNextPage && (
            <div className={styles.listFooter}>
              <Button
                disabled={tasksQuery.isFetchingNextPage}
                onClick={() => void tasksQuery.fetchNextPage()}
                variant="secondary"
              >
                {tasksQuery.isFetchingNextPage && (
                  <LoaderCircle className={styles.spinner} size={16} />
                )}
                {tasksQuery.isFetchingNextPage ? 'Загружаем' : 'Загрузить ещё'}
              </Button>
            </div>
          )}
        </section>
      )}

      {!tasksQuery.isPending && !tasksQuery.isError && tasks.length === 0 && (
        <section className={styles.empty}>
          <ListTodo size={22} />
          <h2>Заданий пока нет</h2>
          <p>Создайте первое задание на основе готового шаблона</p>
          {isManager && editable && (
            <Button asChild variant="secondary">
              <Link to={`/projects/${project.id}/tasks/new`}>
                <Plus size={16} />
                Создать задание
              </Link>
            </Button>
          )}
        </section>
      )}
    </div>
  )
}

function PageState({
  title,
  description,
  to,
}: {
  title: string
  description: string
  to: string
}) {
  return (
    <section className={styles.state} role="alert">
      <AlertCircle size={22} />
      <h1>{title}</h1>
      <p>{description}</p>
      <Button asChild variant="secondary">
        <Link to={to}>Вернуться назад</Link>
      </Button>
    </section>
  )
}

function TaskListSkeleton() {
  return (
    <div className={styles.skeletonList} aria-busy="true">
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
