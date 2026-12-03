import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  Archive,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Circle,
  GripVertical,
  LoaderCircle,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import {
  activateProject,
  archiveProject,
  completeProject,
  createProjectMilestone,
  deleteProjectMilestone,
  reorderProjectMilestones,
  replaceProjectMilestones,
  setProjectMilestoneCompletion,
  updateProject,
  updateProjectMilestone,
  type ProjectMilestonePayload,
  type UpdateProjectPayload,
} from '../../entities/project/api/project-api'
import {
  projectKeys,
  useProject,
  useProjectProgress,
} from '../../entities/project/api/useProjectCatalog'
import {
  getProjectStatusLabel,
  type Project,
  type ProjectMilestone,
  type ProjectProgress,
  type ProjectStatus,
} from '../../entities/project/model/project'
import { useCurrentUser } from '../../entities/user/api/useCurrentUser'
import { getProjectDetailDemoData } from './project-detail-demo-data'
import { MilestoneSequenceEditor } from './MilestoneSequenceEditor'
import styles from './ProjectEditorPage.module.css'

type LifecycleAction = 'activate' | 'complete' | 'archive'

export function ProjectManagementPage() {
  const { projectId = '' } = useParams()
  const initialDemo = useMemo(
    () =>
      import.meta.env.DEV ? getProjectDetailDemoData(projectId) : undefined,
    [projectId],
  )
  const [demo, setDemo] = useState(initialDemo)
  const queryClient = useQueryClient()
  const currentUserQuery = useCurrentUser()
  const projectQuery = useProject(projectId, !demo)
  const progressQuery = useProjectProgress(
    projectId,
    !demo && projectQuery.isSuccess,
  )
  const project = demo?.project ?? projectQuery.data
  const progress = demo?.progress ?? progressQuery.data
  const isOwner =
    Boolean(demo) ||
    Boolean(project && currentUserQuery.data?.id === project.manager.id)

  if (
    !demo &&
    (projectQuery.isPending ||
      currentUserQuery.isPending ||
      progressQuery.isPending)
  ) {
    return <ManagementLoading />
  }

  if (!project || !isOwner) {
    return <ManagementUnavailable />
  }

  return (
    <ProjectManagementContent
      demo={Boolean(demo)}
      onDemoChange={setDemo}
      progress={progress}
      progressPending={!demo && progressQuery.isPending}
      project={project}
      queryClient={queryClient}
    />
  )
}

function ProjectManagementContent({
  project,
  progress,
  progressPending,
  demo,
  onDemoChange,
  queryClient,
}: {
  project: Project
  progress?: ProjectProgress
  progressPending: boolean
  demo: boolean
  onDemoChange: React.Dispatch<
    React.SetStateAction<ReturnType<typeof getProjectDetailDemoData>>
  >
  queryClient: ReturnType<typeof useQueryClient>
}) {
  const [draftMilestones, setDraftMilestones] = useState<
    ProjectMilestonePayload[]
  >(
    () =>
      progress?.milestones.map(({ title, description }) => ({
        title,
        description,
      })) ?? [],
  )
  const [milestoneError, setMilestoneError] = useState('')
  const [confirmingAction, setConfirmingAction] =
    useState<LifecycleAction | null>(null)
  const [savedSection, setSavedSection] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<UpdateProjectPayload>()

  useEffect(() => {
    reset({
      name: project.name,
      description: project.description,
      goal: project.goal,
    })
  }, [project, reset])

  const updateProjectMutation = useMutation({
    mutationFn: (payload: UpdateProjectPayload) =>
      updateProject(project.id, payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(projectKeys.detail(project.id), updated)
      reset({
        name: updated.name,
        description: updated.description,
        goal: updated.goal,
      })
      void queryClient.invalidateQueries({
        queryKey: projectKeys.currentUser('managed'),
      })
      setSavedSection('details')
    },
  })

  const replaceMilestonesMutation = useMutation({
    mutationFn: (milestones: ProjectMilestonePayload[]) =>
      replaceProjectMilestones(project.id, milestones),
    onSuccess: (milestones) => {
      setProgressCache(queryClient, project.id, milestones)
      setSavedSection('milestones')
    },
  })

  const lifecycleMutation = useMutation({
    mutationFn: (action: LifecycleAction) => {
      if (action === 'activate') return activateProject(project.id)
      if (action === 'complete') return completeProject(project.id)
      return archiveProject(project.id)
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(projectKeys.detail(project.id), updated)
      void queryClient.invalidateQueries({
        queryKey: projectKeys.currentUser('managed'),
      })
      setConfirmingAction(null)
    },
  })

  const onDetailsSubmit = handleSubmit((values) => {
    const payload = {
      name: values.name.trim(),
      description: nullableText(values.description),
      goal: nullableText(values.goal),
    }

    if (demo) {
      onDemoChange((current) =>
        current
          ? { ...current, project: { ...current.project, ...payload } }
          : current,
      )
      reset(payload)
      setSavedSection('details')
      return
    }

    updateProjectMutation.mutate(payload)
  })

  const saveDraftMilestones = () => {
    const prepared = draftMilestones.map((milestone) => ({
      title: milestone.title.trim(),
      description: nullableText(milestone.description),
    }))

    if (prepared.some((milestone) => !milestone.title)) {
      setMilestoneError('У каждого этапа должно быть название')
      return
    }

    setMilestoneError('')
    if (demo) {
      updateDemoMilestones(onDemoChange, (current) =>
        prepared.map((milestone, index) =>
          createDemoMilestone(project.id, milestone, index, current[index]),
        ),
      )
      setSavedSection('milestones')
      return
    }
    replaceMilestonesMutation.mutate(prepared)
  }

  const performLifecycleAction = (action: LifecycleAction) => {
    if (demo) {
      const status: ProjectStatus =
        action === 'activate'
          ? 'ACTIVE'
          : action === 'complete'
            ? 'COMPLETED'
            : 'ARCHIVED'
      onDemoChange((current) =>
        current
          ? {
              ...current,
              project: {
                ...current.project,
                status,
                completedAt:
                  status === 'COMPLETED'
                    ? new Date().toISOString()
                    : status === 'ACTIVE'
                      ? null
                      : current.project.completedAt,
              },
            }
          : current,
      )
      setConfirmingAction(null)
      return
    }
    lifecycleMutation.mutate(action)
  }

  const editable = project.status === 'DRAFT' || project.status === 'ACTIVE'

  return (
    <div className={styles.page}>
      <Link className={styles.backLink} to={`/projects/${project.id}`}>
        <ArrowLeft size={15} />К проекту
      </Link>

      <header className={styles.pageHeader}>
        <div>
          <h1>Управление проектом</h1>
          <p>
            Изменения сохраняются отдельно, поэтому можно спокойно работать с
            одним разделом и не затрагивать остальные.
          </p>
        </div>
        <span className={styles.stepBadge}>
          {getProjectStatusLabel(project.status)}
          {demo && ' · демо'}
        </span>
      </header>

      <div className={styles.layout}>
        <main className={styles.mainColumn}>
          <form className={styles.card} onSubmit={onDetailsSubmit}>
            <SectionHeader
              number="01"
              title="Информация"
              description="Название, описание и цель проекта"
            />
            <div className={styles.formGrid}>
              <label className={styles.fullField}>
                <span>Название</span>
                <input
                  disabled={!editable}
                  maxLength={255}
                  {...register('name', {
                    required: 'Введите название проекта',
                    validate: (value) =>
                      Boolean(value.trim()) || 'Введите название проекта',
                  })}
                />
                {errors.name && (
                  <small className={styles.fieldError}>
                    {errors.name.message}
                  </small>
                )}
              </label>
              <label className={styles.fullField}>
                <span>Описание</span>
                <textarea
                  disabled={!editable}
                  rows={4}
                  {...register('description')}
                />
              </label>
              <label className={styles.fullField}>
                <span>Цель</span>
                <textarea disabled={!editable} rows={3} {...register('goal')} />
              </label>
            </div>
            {editable && (
              <div className={styles.sectionActions}>
                {savedSection === 'details' && <span>Сохранено</span>}
                <Button
                  disabled={!isDirty || updateProjectMutation.isPending}
                  type="submit"
                  variant="primary"
                >
                  <Save size={16} />
                  Сохранить изменения
                </Button>
              </div>
            )}
          </form>

          <section className={styles.card}>
            <SectionHeader
              number="02"
              title="Этапы"
              description={milestoneSectionDescription(project.status)}
            />

            {progressPending && (
              <div className={styles.loadingLine}>
                <LoaderCircle className={styles.spinner} size={17} />
                Загружаем этапы
              </div>
            )}

            {progress && project.status === 'DRAFT' && (
              <>
                <MilestoneSequenceEditor
                  disabled={replaceMilestonesMutation.isPending}
                  items={draftMilestones}
                  onChange={(next) => {
                    setDraftMilestones(next)
                    setMilestoneError('')
                  }}
                />
                {milestoneError && (
                  <p className={styles.formError}>{milestoneError}</p>
                )}
                <div className={styles.sectionActions}>
                  {savedSection === 'milestones' && <span>Сохранено</span>}
                  <Button
                    disabled={replaceMilestonesMutation.isPending}
                    onClick={saveDraftMilestones}
                    type="button"
                    variant="primary"
                  >
                    <Save size={16} />
                    Сохранить этапы
                  </Button>
                </div>
              </>
            )}

            {progress && project.status === 'ACTIVE' && (
              <ActiveMilestones
                demo={demo}
                milestones={progress.milestones}
                onDemoChange={onDemoChange}
                projectId={project.id}
                queryClient={queryClient}
              />
            )}

            {progress &&
              (project.status === 'COMPLETED' ||
                project.status === 'ARCHIVED') && (
                <ReadOnlyMilestones milestones={progress.milestones} />
              )}
          </section>
        </main>

        <aside className={styles.sidebar}>
          <LifecyclePanel
            confirming={confirmingAction}
            pending={lifecycleMutation.isPending}
            status={project.status}
            onCancel={() => setConfirmingAction(null)}
            onConfirm={performLifecycleAction}
            onSelect={setConfirmingAction}
          />
        </aside>
      </div>
    </div>
  )
}

function ActiveMilestones({
  projectId,
  milestones,
  demo,
  onDemoChange,
  queryClient,
}: {
  projectId: string
  milestones: ProjectMilestone[]
  demo: boolean
  onDemoChange: React.Dispatch<
    React.SetStateAction<ReturnType<typeof getProjectDetailDemoData>>
  >
  queryClient: ReturnType<typeof useQueryClient>
}) {
  const [newMilestone, setNewMilestone] = useState<ProjectMilestonePayload>({
    title: '',
    description: null,
  })
  const [error, setError] = useState('')
  const [draggedMilestoneId, setDraggedMilestoneId] = useState<string>()
  const [dropTargetId, setDropTargetId] = useState<string>()
  const mutation = useMutation({
    mutationFn: (operation: () => Promise<ProjectMilestone[]>) => operation(),
    onSuccess: (next) => setProgressCache(queryClient, projectId, next),
  })

  const run = (operation: () => Promise<ProjectMilestone[]>) => {
    if (!demo) mutation.mutate(operation)
  }

  const updateDemo = (
    transform: (items: ProjectMilestone[]) => ProjectMilestone[],
  ) => updateDemoMilestones(onDemoChange, transform)

  const finishDragging = () => {
    setDraggedMilestoneId(undefined)
    setDropTargetId(undefined)
  }

  const moveTo = (sourceId: string, destinationId: string) => {
    if (sourceId === destinationId) {
      finishDragging()
      return
    }

    const sourceIndex = milestones.findIndex(({ id }) => id === sourceId)
    const destinationIndex = milestones.findIndex(
      ({ id }) => id === destinationId,
    )
    if (sourceIndex < 0 || destinationIndex < 0) {
      finishDragging()
      return
    }

    const next = [...milestones]
    const [moved] = next.splice(sourceIndex, 1)
    next.splice(destinationIndex, 0, moved)

    if (demo) {
      updateDemo(() => next)
    } else {
      run(() =>
        reorderProjectMilestones(
          projectId,
          next.map(({ id }) => id),
        ),
      )
    }
    finishDragging()
  }

  const add = () => {
    const payload = {
      title: newMilestone.title.trim(),
      description: nullableText(newMilestone.description),
    }
    if (!payload.title) {
      setError('Введите название этапа')
      return
    }
    setError('')
    if (demo) {
      updateDemo((items) => [
        ...items,
        createDemoMilestone(projectId, payload, items.length),
      ])
      setNewMilestone({ title: '', description: null })
      return
    }
    run(async () => [
      ...milestones,
      await createProjectMilestone(projectId, payload),
    ])
    setNewMilestone({ title: '', description: null })
  }

  return (
    <div className={styles.activeMilestones}>
      {milestones.map((milestone, index) => (
        <ActiveMilestoneItem
          busy={mutation.isPending}
          dragging={draggedMilestoneId === milestone.id}
          dropTarget={
            dropTargetId === milestone.id && draggedMilestoneId !== milestone.id
          }
          key={milestone.id}
          milestone={milestone}
          onDragEnd={finishDragging}
          onDragOver={(event) => {
            if (mutation.isPending || !draggedMilestoneId) return
            event.preventDefault()
            event.dataTransfer.dropEffect = 'move'
            setDropTargetId(milestone.id)
          }}
          onDragStart={(event) => {
            event.dataTransfer.effectAllowed = 'move'
            event.dataTransfer.setData('text/plain', milestone.id)
            setDraggedMilestoneId(milestone.id)
            setDropTargetId(milestone.id)
          }}
          onDrop={(event) => {
            event.preventDefault()
            if (draggedMilestoneId) {
              moveTo(draggedMilestoneId, milestone.id)
            }
          }}
          onComplete={() => {
            if (demo) {
              updateDemo((items) =>
                items.map((item) =>
                  item.id === milestone.id
                    ? {
                        ...item,
                        completed: !item.completed,
                        completedAt: !item.completed
                          ? new Date().toISOString()
                          : null,
                      }
                    : item,
                ),
              )
              return
            }
            run(async () => {
              const updated = await setProjectMilestoneCompletion(
                milestone.id,
                !milestone.completed,
              )
              return milestones.map((item) =>
                item.id === updated.id ? updated : item,
              )
            })
          }}
          onDelete={() => {
            if (demo) {
              updateDemo((items) =>
                items.filter((item) => item.id !== milestone.id),
              )
              return
            }
            run(async () => {
              await deleteProjectMilestone(milestone.id)
              return milestones.filter((item) => item.id !== milestone.id)
            })
          }}
          onMove={(offset) => {
            const destination = index + offset
            if (destination < 0 || destination >= milestones.length) return
            const next = [...milestones]
            ;[next[index], next[destination]] = [next[destination], next[index]]
            if (demo) {
              updateDemo(() => next)
              return
            }
            run(() =>
              reorderProjectMilestones(
                projectId,
                next.map(({ id }) => id),
              ),
            )
          }}
          onSave={(payload) => {
            if (demo) {
              updateDemo((items) =>
                items.map((item) =>
                  item.id === milestone.id ? { ...item, ...payload } : item,
                ),
              )
              return
            }
            run(async () => {
              const updated = await updateProjectMilestone(
                milestone.id,
                payload,
              )
              return milestones.map((item) =>
                item.id === updated.id ? updated : item,
              )
            })
          }}
        />
      ))}

      <div className={styles.newMilestoneForm}>
        <div className={styles.newMilestoneHeading}>
          <Plus size={16} />
          <strong>Новый этап</strong>
        </div>
        <label>
          <span>Название</span>
          <input
            maxLength={255}
            onChange={(event) =>
              setNewMilestone((current) => ({
                ...current,
                title: event.target.value,
              }))
            }
            placeholder="Следующий результат"
            value={newMilestone.title}
          />
        </label>
        <label>
          <span>Описание</span>
          <textarea
            onChange={(event) =>
              setNewMilestone((current) => ({
                ...current,
                description: event.target.value,
              }))
            }
            rows={2}
            value={newMilestone.description ?? ''}
          />
        </label>
        {error && <small className={styles.fieldError}>{error}</small>}
        <Button disabled={mutation.isPending} onClick={add} type="button">
          <Plus size={16} />
          Добавить этап
        </Button>
      </div>
    </div>
  )
}

function ActiveMilestoneItem({
  milestone,
  busy,
  dragging,
  dropTarget,
  onSave,
  onComplete,
  onDelete,
  onMove,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
}: {
  milestone: ProjectMilestone
  busy: boolean
  dragging: boolean
  dropTarget: boolean
  onSave: (payload: ProjectMilestonePayload) => void
  onComplete: () => void
  onDelete: () => void
  onMove: (offset: -1 | 1) => void
  onDragStart: React.DragEventHandler<HTMLSpanElement>
  onDragOver: React.DragEventHandler<HTMLElement>
  onDrop: React.DragEventHandler<HTMLElement>
  onDragEnd: React.DragEventHandler<HTMLSpanElement>
}) {
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(milestone.title)
  const [description, setDescription] = useState(milestone.description ?? '')

  return (
    <article
      className={[
        styles.activeMilestone,
        dragging ? styles.draggingMilestone : '',
        dropTarget ? styles.milestoneDropTarget : '',
      ]
        .filter(Boolean)
        .join(' ')}
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      <button
        aria-label={
          milestone.completed ? 'Вернуть этап в работу' : 'Завершить этап'
        }
        className={styles.completionButton}
        disabled={busy}
        onClick={onComplete}
        type="button"
      >
        {milestone.completed ? (
          <Check size={18} strokeWidth={3} />
        ) : (
          <Circle size={17} strokeWidth={2.25} />
        )}
      </button>

      <div className={styles.activeMilestoneContent}>
        {editing ? (
          <div className={styles.activeMilestoneForm}>
            <label>
              <span>Название</span>
              <input
                maxLength={255}
                onChange={(event) => setTitle(event.target.value)}
                value={title}
              />
            </label>
            <label>
              <span>Описание</span>
              <textarea
                onChange={(event) => setDescription(event.target.value)}
                rows={2}
                value={description}
              />
            </label>
            <div className={styles.inlineActions}>
              <Button
                onClick={() => setEditing(false)}
                size="small"
                type="button"
              >
                Отмена
              </Button>
              <Button
                disabled={!title.trim() || busy}
                onClick={() => {
                  onSave({
                    title: title.trim(),
                    description: nullableText(description),
                  })
                  setEditing(false)
                }}
                size="small"
                type="button"
                variant="primary"
              >
                Сохранить
              </Button>
            </div>
          </div>
        ) : (
          <>
            <strong>{milestone.title}</strong>
            {milestone.description && <p>{milestone.description}</p>}
          </>
        )}
      </div>

      {!editing && (
        <div className={styles.milestoneActions}>
          <span
            aria-label="Перетащить этап"
            className={styles.activeDragHandle}
            draggable={!busy}
            onDragEnd={onDragEnd}
            onDragStart={onDragStart}
            role="button"
            tabIndex={busy ? -1 : 0}
            title="Перетащить этап"
          >
            <GripVertical size={16} />
          </span>
          <Button
            aria-label="Выше"
            disabled={busy}
            onClick={() => onMove(-1)}
            size="icon"
            type="button"
            variant="ghost"
          >
            <ArrowUp size={16} />
          </Button>
          <Button
            aria-label="Ниже"
            disabled={busy}
            onClick={() => onMove(1)}
            size="icon"
            type="button"
            variant="ghost"
          >
            <ArrowDown size={16} />
          </Button>
          <Button
            aria-label="Редактировать"
            disabled={busy}
            onClick={() => setEditing(true)}
            size="icon"
            type="button"
            variant="ghost"
          >
            <Pencil size={16} />
          </Button>
          <Button
            aria-label="Удалить"
            disabled={busy}
            onClick={onDelete}
            size="icon"
            type="button"
            variant="ghost"
          >
            <Trash2 size={16} />
          </Button>
        </div>
      )}
    </article>
  )
}

function ReadOnlyMilestones({
  milestones,
}: {
  milestones: ProjectMilestone[]
}) {
  return (
    <ol className={styles.readOnlyMilestones}>
      {milestones.map((milestone, index) => (
        <li key={milestone.id}>
          <span>{milestone.completed ? <Check size={14} /> : index + 1}</span>
          <div>
            <strong>{milestone.title}</strong>
            {milestone.description && <p>{milestone.description}</p>}
          </div>
        </li>
      ))}
    </ol>
  )
}

function LifecyclePanel({
  status,
  confirming,
  pending,
  onSelect,
  onCancel,
  onConfirm,
}: {
  status: ProjectStatus
  confirming: LifecycleAction | null
  pending: boolean
  onSelect: (action: LifecycleAction) => void
  onCancel: () => void
  onConfirm: (action: LifecycleAction) => void
}) {
  const actions = lifecycleActions(status)
  const selected = actions.find(({ action }) => action === confirming)

  return (
    <section className={styles.card}>
      <SectionHeader
        number="03"
        title="Состояние"
        description="Управление доступностью и жизненным циклом проекта"
      />
      <div className={styles.lifecycleStatus}>
        <span>{getProjectStatusLabel(status)}</span>
        <p>{statusDescription(status)}</p>
      </div>

      {selected ? (
        <div className={styles.confirmation}>
          <strong>{selected.confirmTitle}</strong>
          <p>{selected.confirmDescription}</p>
          <div>
            <Button
              disabled={pending}
              onClick={onCancel}
              size="small"
              type="button"
            >
              Отмена
            </Button>
            <Button
              disabled={pending}
              onClick={() => onConfirm(selected.action)}
              size="small"
              type="button"
              variant="primary"
            >
              Подтвердить
            </Button>
          </div>
        </div>
      ) : (
        <div className={styles.lifecycleActions}>
          {actions.map(({ action, label, icon: Icon }) => (
            <Button key={action} onClick={() => onSelect(action)} type="button">
              <Icon size={16} />
              {label}
            </Button>
          ))}
        </div>
      )}
    </section>
  )
}

function SectionHeader({
  number,
  title,
  description,
}: {
  number: string
  title: string
  description: string
}) {
  return (
    <div className={styles.sectionHeader}>
      <span>{number}</span>
      <div>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
    </div>
  )
}

function lifecycleActions(status: ProjectStatus) {
  if (status === 'DRAFT')
    return [
      {
        action: 'activate' as const,
        label: 'Активировать',
        icon: Check,
        confirmTitle: 'Активировать проект?',
        confirmDescription:
          'Проект появится в каталоге, после чего можно будет собирать команды.',
      },
      archiveAction,
    ]
  if (status === 'ACTIVE')
    return [
      {
        action: 'complete' as const,
        label: 'Завершить',
        icon: Check,
        confirmTitle: 'Завершить проект?',
        confirmDescription: 'Редактирование проекта станет недоступно.',
      },
      archiveAction,
    ]
  if (status === 'COMPLETED') return [archiveAction]
  return [
    {
      action: 'activate' as const,
      label: 'Восстановить',
      icon: RotateCcw,
      confirmTitle: 'Восстановить проект?',
      confirmDescription: 'Проект снова станет активным.',
    },
  ]
}

const archiveAction = {
  action: 'archive' as const,
  label: 'Архивировать',
  icon: Archive,
  confirmTitle: 'Архивировать проект?',
  confirmDescription: 'Он исчезнет из активной работы, но данные сохранятся.',
}

function statusDescription(status: ProjectStatus) {
  if (status === 'DRAFT') return 'Виден только вам и готовится к запуску'
  if (status === 'ACTIVE')
    return 'Доступен участникам и отображается в каталоге'
  if (status === 'COMPLETED')
    return 'Работа завершена, данные доступны для просмотра'
  return 'Проект скрыт из активной работы'
}

function milestoneSectionDescription(status: ProjectStatus) {
  if (status === 'DRAFT')
    return 'В черновике последовательность сохраняется целиком одним запросом'
  if (status === 'ACTIVE')
    return 'Добавляйте, редактируйте и отмечайте этапы по отдельности'
  return 'Для завершённого или архивного проекта этапы доступны только для просмотра'
}

function setProgressCache(
  queryClient: ReturnType<typeof useQueryClient>,
  projectId: string,
  milestones: ProjectMilestone[],
) {
  queryClient.setQueryData(
    projectKeys.progress(projectId),
    buildProgress(milestones),
  )
}

function buildProgress(milestones: ProjectMilestone[]): ProjectProgress {
  const ordered = milestones.map((item, position) => ({ ...item, position }))
  const completedCount = ordered.filter(({ completed }) => completed).length
  return {
    milestones: ordered,
    completedCount,
    totalCount: ordered.length,
    progressPercent: ordered.length
      ? Math.round((completedCount / ordered.length) * 100)
      : 0,
    currentMilestone: ordered.find(({ completed }) => !completed) ?? null,
  }
}

function updateDemoMilestones(
  setter: React.Dispatch<
    React.SetStateAction<ReturnType<typeof getProjectDetailDemoData>>
  >,
  transform: (items: ProjectMilestone[]) => ProjectMilestone[],
) {
  setter((current) =>
    current
      ? {
          ...current,
          progress: buildProgress(transform(current.progress.milestones)),
        }
      : current,
  )
}

function createDemoMilestone(
  projectId: string,
  payload: ProjectMilestonePayload,
  position: number,
  previous?: ProjectMilestone,
): ProjectMilestone {
  return {
    id: previous?.id ?? `${projectId}-milestone-${Date.now()}-${position}`,
    projectId,
    position,
    title: payload.title,
    description: payload.description,
    completed: previous?.completed ?? false,
    completedAt: previous?.completedAt ?? null,
    createdAt: previous?.createdAt ?? new Date().toISOString(),
  }
}

function nullableText(value: string | null | undefined) {
  return value?.trim() || null
}

function ManagementLoading() {
  return (
    <div className={styles.pageState}>
      <LoaderCircle className={styles.spinner} size={22} />
      <p>Загружаем управление проектом</p>
    </div>
  )
}

function ManagementUnavailable() {
  return (
    <div className={styles.pageState}>
      <AlertCircle size={22} />
      <h1>Управление недоступно</h1>
      <p>Эта страница доступна только владельцу проекта</p>
      <Button asChild>
        <Link to="/projects/managed">К моим проектам</Link>
      </Button>
    </div>
  )
}
