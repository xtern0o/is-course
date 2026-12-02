import {
  AlertCircle,
  BookOpen,
  Code2,
  FolderOpen,
  LoaderCircle,
  Plus,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { type CurrentUserProjectScope } from '../../entities/project/api/project-api'
import { useCurrentUserProjects } from '../../entities/project/api/useProjectCatalog'
import {
  getProjectStatusLabel,
  getProjectTypeLabel,
  type ProjectStatus,
  type ProjectSummary,
} from '../../entities/project/model/project'
import { cn } from '../../shared/lib/cn'
import {
  managedProjectDemoData,
  participatingProjectDemoData,
} from './project-demo-data'
import styles from './CurrentUserProjectsPage.module.css'

interface CurrentUserProjectsPageProps {
  scope: CurrentUserProjectScope
}

const pageContent = {
  participating: {
    title: 'Участвую',
    description: 'Проекты, в командах которых вы состоите',
    emptyTitle: 'Вы пока не участвуете в проектах',
    emptyDescription: 'Найдите подходящий проект в каталоге и подайте заявку',
    demo: participatingProjectDemoData,
  },
  managed: {
    title: 'Управляю',
    description: 'Созданные вами проекты на всех этапах работы',
    emptyTitle: 'У вас пока нет проектов',
    emptyDescription:
      'Создайте проект, чтобы собрать команду и назначить задания',
    demo: managedProjectDemoData,
  },
} satisfies Record<
  CurrentUserProjectScope,
  {
    title: string
    description: string
    emptyTitle: string
    emptyDescription: string
    demo: ProjectSummary[]
  }
>

const dateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

export function CurrentUserProjectsPage({
  scope,
}: CurrentUserProjectsPageProps) {
  const content = pageContent[scope]
  const query = useCurrentUserProjects(scope)
  const loadedProjects = query.data?.pages.flatMap((page) => page.content) ?? []
  const showingDemo =
    import.meta.env.DEV &&
    !query.isPending &&
    !query.isError &&
    loadedProjects.length === 0
  const projects = showingDemo ? content.demo : loadedProjects

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1>{content.title}</h1>
          <p>{content.description}</p>
        </div>
        {scope === 'managed' && (
          <div className={styles.headerActions}>
            {import.meta.env.DEV && (
              <Button asChild variant="secondary">
                <Link to={`/projects/${managedProjectDemoData[1].id}/manage`}>
                  Демо управления
                </Link>
              </Button>
            )}
            <Button asChild variant="primary">
              <Link to="/projects/new">
                <Plus size={16} />
                Создать проект
              </Link>
            </Button>
          </div>
        )}
      </header>

      <div className={styles.resultsHeader}>
        <p>
          {query.isPending
            ? 'Загружаем проекты'
            : showingDemo
              ? 'Демо-проекты'
              : projects.length > 0
                ? `Загружено: ${projects.length}`
                : 'Проектов пока нет'}
        </p>
      </div>

      {query.isPending && <ProjectListSkeleton />}

      {query.isError && (
        <section className={styles.state} role="alert">
          <AlertCircle size={22} aria-hidden="true" />
          <h2>Не удалось загрузить проекты</h2>
          <p>Проверьте соединение и повторите запрос</p>
          <Button variant="secondary" onClick={() => void query.refetch()}>
            Повторить
          </Button>
        </section>
      )}

      {!query.isPending && !query.isError && projects.length === 0 && (
        <section className={styles.state}>
          <FolderOpen size={22} aria-hidden="true" />
          <h2>{content.emptyTitle}</h2>
          <p>{content.emptyDescription}</p>
        </section>
      )}

      {!query.isError && projects.length > 0 && (
        <section className={styles.list} aria-label={content.title}>
          {projects.map((project) => (
            <ProjectRow key={project.id} project={project} />
          ))}
        </section>
      )}

      {!showingDemo && query.hasNextPage && (
        <div className={styles.loadMore}>
          <Button
            variant="secondary"
            disabled={query.isFetchingNextPage}
            onClick={() => void query.fetchNextPage()}
          >
            {query.isFetchingNextPage && (
              <LoaderCircle
                className={styles.spinner}
                size={16}
                aria-hidden="true"
              />
            )}
            {query.isFetchingNextPage ? 'Загружаем' : 'Показать ещё'}
          </Button>
        </div>
      )}
    </div>
  )
}

function ProjectRow({ project }: { project: ProjectSummary }) {
  const TypeIcon = project.type === 'EDUCATIONAL' ? BookOpen : Code2

  return (
    <Link className={styles.project} to={`/projects/${project.id}`}>
      <span
        className={cn(
          styles.projectIcon,
          project.type === 'EDUCATIONAL'
            ? styles.educationalIcon
            : styles.developmentIcon,
        )}
        aria-hidden="true"
      >
        <TypeIcon size={18} strokeWidth={1.9} />
      </span>

      <div className={styles.projectMain}>
        <h2>{project.name}</h2>
        <p>{project.description || 'Описание пока не добавлено'}</p>
      </div>

      <span
        className={cn(
          styles.typeBadge,
          project.type === 'EDUCATIONAL'
            ? styles.educational
            : styles.development,
        )}
      >
        {getProjectTypeLabel(project.type)}
      </span>

      <ProjectStatusBadge status={project.status} />

      <time dateTime={project.createdAt}>
        {dateFormatter.format(new Date(project.createdAt))}
      </time>
    </Link>
  )
}

function ProjectStatusBadge({ status }: { status: ProjectStatus }) {
  return (
    <span
      className={cn(
        styles.statusBadge,
        status === 'ACTIVE' && styles.active,
        status === 'DRAFT' && styles.draft,
        status === 'COMPLETED' && styles.completed,
        status === 'ARCHIVED' && styles.archived,
      )}
    >
      {getProjectStatusLabel(status)}
    </span>
  )
}

function ProjectListSkeleton() {
  return (
    <section
      className={styles.list}
      aria-busy="true"
      aria-label="Загрузка проектов"
    >
      {Array.from({ length: 4 }, (_, index) => (
        <div className={styles.skeletonRow} key={index}>
          <span className={styles.skeletonIcon} />
          <div>
            <span />
            <span />
          </div>
          <span />
          <span />
          <span />
        </div>
      ))}
    </section>
  )
}
