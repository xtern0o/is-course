import {
  AlertCircle,
  AtSign,
  CalendarClock,
  FileText,
  FolderKanban,
  LoaderCircle,
  Trash2,
  UserRound,
  UsersRound,
  X,
} from 'lucide-react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { useTaskAssignments } from '../../entities/assignment/api/useTeamAssignments'
import { useProject } from '../../entities/project/api/useProjectCatalog'
import { deleteTask } from '../../entities/task/api/task-api'
import { taskKeys, useTask } from '../../entities/task/api/useProjectTasks'
import { useCurrentUser } from '../../entities/user/api/useCurrentUser'
import {
  canManageOwnedResource,
  isResourceOwner,
} from '../../entities/user/model/user'
import { TaskAssignmentsPanel } from '../../features/assignment-management/ui/TaskAssignmentsPanel'
import { cn } from '../../shared/lib/cn'
import styles from './TaskPage.module.css'

const dateTimeFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

export function TaskBreadcrumb() {
  const { taskId = '' } = useParams()
  const taskQuery = useTask(taskId)
  return taskQuery.data?.title ?? 'Задание'
}

export function TaskPage() {
  const { projectId = '', taskId = '' } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const taskQuery = useTask(taskId)
  const projectQuery = useProject(projectId)
  const currentUserQuery = useCurrentUser()
  const assignmentsQuery = useTaskAssignments(taskId)
  const task = taskQuery.data
  const project = projectQuery.data
  const [renderedAt] = useState(() => Date.now())
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  const deleteMutation = useMutation({
    mutationFn: () => deleteTask(taskId),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: taskKeys.detail(taskId) })
      void queryClient.invalidateQueries({
        queryKey: taskKeys.project(projectId),
      })
      navigate(`/projects/${projectId}/tasks`, { replace: true })
    },
  })

  if (taskQuery.isPending || projectQuery.isPending) {
    return (
      <div className={styles.state} aria-live="polite">
        <LoaderCircle className={styles.spinner} size={20} />
        Загружаем задание
      </div>
    )
  }

  if (
    !task ||
    !project ||
    task.projectId !== project.id ||
    taskQuery.isError ||
    projectQuery.isError
  ) {
    return (
      <section className={styles.state} role="alert">
        <AlertCircle size={22} />
        <h1>Не удалось открыть задание</h1>
        <p>Задание не найдено или у вас нет к нему доступа</p>
        <Button asChild variant="secondary">
          <Link to={`/projects/${projectId}/tasks`}>Вернуться к заданиям</Link>
        </Button>
      </section>
    )
  }

  const deadlinePassed =
    task.deadlineAt !== null && new Date(task.deadlineAt).getTime() < renderedAt
  const editable = project.status === 'DRAFT' || project.status === 'ACTIVE'
  const hasAssignments = Boolean(assignmentsQuery.data?.content.length)
  const taskContent = getTaskContent(
    task.instructions,
    task.template.description,
    task.template.expectedResult,
  )
  const canManage = canManageOwnedResource(
    currentUserQuery.data,
    project.manager.id,
  )
  const isManager = isResourceOwner(
    currentUserQuery.data,
    project.manager.id,
  )

  return (
    <div className={styles.page}>
      <header className={styles.hero}>
        <div className={styles.heroTop}>
          <span
            className={cn(
              styles.deadlineBadge,
              deadlinePassed && styles.expiredDeadline,
            )}
          >
            <CalendarClock size={14} />
            {task.deadlineAt
              ? `до ${dateTimeFormatter.format(new Date(task.deadlineAt))}`
              : 'Без срока'}
          </span>
          <div className={styles.heroActions}>
            <span className={styles.createdAt}>
              Создано {dateTimeFormatter.format(new Date(task.createdAt))}
            </span>
            {canManage && (
              <Button
                aria-label="Удалить задание"
                disabled={
                  !editable || assignmentsQuery.isPending || hasAssignments
                }
                onClick={() => setConfirmingDelete(true)}
                size="small"
                title={
                  hasAssignments
                    ? 'Назначенное задание удалить нельзя'
                    : 'Удалить задание'
                }
                variant="danger"
              >
                <Trash2 size={15} />
                Удалить
              </Button>
            )}
          </div>
        </div>

        <h1>{task.title}</h1>

        <div className={styles.heroMeta}>
          <Link to={`/projects/${project.id}`}>
            <FolderKanban size={15} />
            {project.name}
          </Link>
          <Link to={`/task-templates/${task.template.id}`}>
            <FileText size={15} />
            {task.template.title}
          </Link>
          <span
            className={styles.metaAuthor}
            title={task.createdBy.displayName}
          >
            <AtSign size={15} />
            {task.createdBy.username}
          </span>
          <span className={styles.metaAuthor}>
            {task.executionMode === 'TEAM' ? (
              <UsersRound size={15} />
            ) : (
              <UserRound size={15} />
            )}
            {task.executionMode === 'TEAM'
              ? 'Командное выполнение'
              : 'Индивидуальное выполнение'}
          </span>
        </div>

        {canManage && confirmingDelete && (
          <div className={styles.deleteConfirmation} role="alert">
            <div>
              <strong>Удалить задание?</strong>
              <span>Это действие нельзя отменить</span>
            </div>
            <Button
              disabled={deleteMutation.isPending}
              onClick={() => deleteMutation.mutate()}
              size="small"
              variant="danger"
            >
              {deleteMutation.isPending && (
                <LoaderCircle className={styles.spinner} size={15} />
              )}
              Подтвердить
            </Button>
            <Button
              aria-label="Отменить удаление"
              onClick={() => setConfirmingDelete(false)}
              size="icon"
              variant="ghost"
            >
              <X size={16} />
            </Button>
          </div>
        )}
      </header>

      <main className={styles.contentGrid}>
        <section className={styles.card}>
          <header className={styles.sectionHeader}>
            <div>
              <h2>Инструкции</h2>
              <p>Что нужно подготовить и передать на проверку</p>
            </div>
          </header>
          <div className={styles.instructions}>
            {taskContent.instructions || 'Отдельные инструкции не добавлены'}
          </div>
        </section>

        <section className={styles.card}>
          <header className={styles.sectionHeader}>
            <div>
              <h2>Ожидаемый результат</h2>
              <p>Что должно получиться по итогам выполнения задания</p>
            </div>
          </header>
          <p className={styles.expectedResult}>
            {taskContent.expectedResult || 'Ожидаемый результат не указан'}
          </p>
        </section>
      </main>

      <TaskAssignmentsPanel
        canRevoke={editable && canManage}
        editable={editable && isManager}
        projectId={project.id}
        taskId={task.id}
        templateId={task.template.id}
      />
    </div>
  )
}

function getTaskContent(
  sourceInstructions: string,
  templateDescription: string | null,
  templateExpectedResult: string | null,
) {
  const expectedResultBlock = sourceInstructions.match(
    /\n\s*\nОжидаемый результат:\s*\n([\s\S]+)$/i,
  )
  let instructions = expectedResultBlock?.index !== undefined
    ? sourceInstructions.slice(0, expectedResultBlock.index).trim()
    : sourceInstructions.trim()

  if (
    templateDescription &&
    instructions === templateDescription.trim()
  ) {
    instructions = ''
  }

  return {
    instructions,
    expectedResult:
      expectedResultBlock?.[1].trim() || templateExpectedResult?.trim() || '',
  }
}
