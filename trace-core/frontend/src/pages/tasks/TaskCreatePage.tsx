import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  FileText,
  LoaderCircle,
  Plus,
  RefreshCw,
  UserRound,
  UsersRound,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { useProject } from '../../entities/project/api/useProjectCatalog'
import {
  createTask,
  type CreateTaskPayload,
} from '../../entities/task/api/task-api'
import { taskKeys } from '../../entities/task/api/useProjectTasks'
import { useTaskTemplates } from '../../entities/task-template/api/useTaskTemplates'
import type { TaskTemplateSummary } from '../../entities/task-template/model/task-template'
import type { TaskExecutionMode } from '../../entities/task/model/task'
import { useCurrentUser } from '../../entities/user/api/useCurrentUser'
import styles from './TaskCreatePage.module.css'

type TaskFormValues = {
  title: string
  instructions: string
  deadlineAt: string
  executionMode: TaskExecutionMode
}

const deadlineFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

export function TaskCreatePage() {
  const { projectId = '' } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const projectQuery = useProject(projectId)
  const currentUserQuery = useCurrentUser()
  const templatesQuery = useTaskTemplates('available')
  const [selectedTemplateId, setSelectedTemplateId] = useState('')
  const [openedAt] = useState(() => Date.now())
  const templates = useMemo(
    () => templatesQuery.data?.pages.flatMap(({ content }) => content) ?? [],
    [templatesQuery.data?.pages],
  )
  const project = projectQuery.data
  const isManager =
    Boolean(project) && currentUserQuery.data?.id === project?.manager.id
  const editable = project?.status === 'DRAFT' || project?.status === 'ACTIVE'
  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = useForm<TaskFormValues>({
    defaultValues: {
      title: '',
      instructions: '',
      deadlineAt: '',
      executionMode: 'TEAM',
    },
  })
  const [
    currentTitle = '',
    currentDeadline = '',
    currentExecutionMode = 'TEAM',
  ] = useWatch({
    control,
    name: ['title', 'deadlineAt', 'executionMode'],
  })

  const mutation = useMutation({
    mutationFn: (payload: CreateTaskPayload) => createTask(projectId, payload),
    onSuccess: (task) => {
      queryClient.setQueryData(taskKeys.detail(task.id), task)
      void queryClient.invalidateQueries({
        queryKey: taskKeys.project(projectId),
      })
      navigate(`/projects/${projectId}/tasks/${task.id}`)
    },
  })

  const selectTemplate = (template: TaskTemplateSummary) => {
    setSelectedTemplateId(template.id)
    setValue('title', template.title, {
      shouldDirty: true,
      shouldValidate: true,
    })
  }

  const submit = handleSubmit((values) => {
    if (!selectedTemplateId) return

    mutation.mutate({
      templateId: selectedTemplateId,
      title: values.title.trim(),
      instructions: values.instructions.trim(),
      deadlineAt: values.deadlineAt
        ? new Date(values.deadlineAt).toISOString()
        : null,
      executionMode: values.executionMode,
    })
  })

  if (projectQuery.isPending || currentUserQuery.isPending) {
    return (
      <div className={styles.state} aria-live="polite">
        <LoaderCircle className={styles.spinner} size={20} />
        Загружаем проект
      </div>
    )
  }

  if (!project || projectQuery.isError) {
    return (
      <PageState
        description="Проект не найден или данные временно недоступны"
        title="Не удалось создать задание"
        to="/projects/catalog"
      />
    )
  }

  if (!isManager) {
    return (
      <PageState
        description="Создавать задания может только управляющий проектом"
        title="Недостаточно прав"
        to={`/projects/${project.id}`}
      />
    )
  }

  if (!editable) {
    return (
      <PageState
        description="Завершённый или архивный проект нельзя изменять"
        title="Создание заданий недоступно"
        to={`/projects/${project.id}/tasks`}
      />
    )
  }

  return (
    <div className={styles.page}>
      <Link className={styles.backLink} to={`/projects/${project.id}/tasks`}>
        <ArrowLeft size={15} />К заданиям
      </Link>

      <header className={styles.header}>
        <div>
          <h1>Новое задание</h1>
          <p>
            Выберите основу и настройте задание для проекта{' '}
            <strong>{project.name}</strong>
          </p>
        </div>
        <span>Создание</span>
      </header>

      <form className={styles.layout} onSubmit={submit}>
        <div className={styles.mainColumn}>
          <section className={styles.card}>
            <SectionHeader
              description="Шаблон определяет ожидаемый результат и доступные параметры"
              number="01"
              title="Выберите шаблон"
            />

            {templatesQuery.isPending && <TemplateSkeleton />}

            {templatesQuery.isError && templates.length === 0 && (
              <div className={styles.inlineState} role="alert">
                <AlertCircle size={19} />
                <div>
                  <strong>Не удалось загрузить шаблоны</strong>
                  <span>Повторите запрос через несколько секунд</span>
                </div>
                <Button
                  onClick={() => void templatesQuery.refetch()}
                  size="small"
                  type="button"
                  variant="secondary"
                >
                  <RefreshCw size={14} />
                  Повторить
                </Button>
              </div>
            )}

            {!templatesQuery.isPending &&
              !templatesQuery.isError &&
              templates.length === 0 && (
                <div className={styles.inlineState}>
                  <FileText size={19} />
                  <div>
                    <strong>Шаблонов пока нет</strong>
                    <span>Сначала создайте шаблон задания</span>
                  </div>
                  <Button asChild size="small" variant="secondary">
                    <Link to="/task-templates/new">
                      <Plus size={14} />
                      Создать шаблон
                    </Link>
                  </Button>
                </div>
              )}

            {templates.length > 0 && (
              <div className={styles.templateList}>
                {templates.map((template) => {
                  const selected = template.id === selectedTemplateId

                  return (
                    <button
                      aria-pressed={selected}
                      className={selected ? styles.selectedTemplate : undefined}
                      key={template.id}
                      onClick={() => selectTemplate(template)}
                      type="button"
                    >
                      <span className={styles.templateIcon}>
                        {selected ? (
                          <Check size={17} />
                        ) : (
                          <FileText size={17} />
                        )}
                      </span>
                      <span className={styles.templateText}>
                        <strong>{template.title}</strong>
                        <span>
                          {template.description || 'Описание не добавлено'}
                        </span>
                      </span>
                      <span className={styles.templateResult}>
                        <small>Результат</small>
                        <span>{template.expectedResult || 'Не указан'}</span>
                      </span>
                    </button>
                  )
                })}
              </div>
            )}

            {templatesQuery.hasNextPage && (
              <Button
                className={styles.loadTemplates}
                disabled={templatesQuery.isFetchingNextPage}
                onClick={() => void templatesQuery.fetchNextPage()}
                size="small"
                type="button"
                variant="ghost"
              >
                {templatesQuery.isFetchingNextPage && (
                  <LoaderCircle className={styles.spinner} size={14} />
                )}
                {templatesQuery.isFetchingNextPage
                  ? 'Загружаем'
                  : 'Показать ещё шаблоны'}
              </Button>
            )}
          </section>

          <section className={styles.card}>
            <SectionHeader
              description="Название и инструкции будут видны всем назначенным командам"
              number="02"
              title="Опишите задание"
            />

            <div className={styles.formFields}>
              <label>
                <span>Название</span>
                <input
                  maxLength={255}
                  placeholder="Например, подготовить защиту прототипа"
                  {...register('title', {
                    required: 'Введите название задания',
                    validate: (value) =>
                      Boolean(value.trim()) || 'Введите название задания',
                  })}
                />
                {errors.title && (
                  <small className={styles.fieldError}>
                    {errors.title.message}
                  </small>
                )}
              </label>

              <fieldset className={styles.modeField}>
                <legend>Формат выполнения</legend>
                <div className={styles.modeOptions}>
                  <button
                    className={
                      currentExecutionMode === 'TEAM'
                        ? styles.selectedMode
                        : undefined
                    }
                    onClick={() =>
                      setValue('executionMode', 'TEAM', {
                        shouldDirty: true,
                      })
                    }
                    type="button"
                  >
                    <UsersRound size={18} />
                    <span>
                      <strong>Командное</strong>
                      <small>Участники видят общую историю попыток</small>
                    </span>
                  </button>
                  <button
                    className={
                      currentExecutionMode === 'INDIVIDUAL'
                        ? styles.selectedMode
                        : undefined
                    }
                    onClick={() =>
                      setValue('executionMode', 'INDIVIDUAL', {
                        shouldDirty: true,
                      })
                    }
                    type="button"
                  >
                    <UserRound size={18} />
                    <span>
                      <strong>Индивидуальное</strong>
                      <small>Участник видит только свои попытки</small>
                    </span>
                  </button>
                </div>
              </fieldset>

              <label>
                <span>Инструкции</span>
                <textarea
                  placeholder="Опишите порядок работы, требования и формат результата"
                  rows={9}
                  {...register('instructions', {
                    required: 'Добавьте инструкции',
                    validate: (value) =>
                      Boolean(value.trim()) || 'Добавьте инструкции',
                  })}
                />
                {errors.instructions && (
                  <small className={styles.fieldError}>
                    {errors.instructions.message}
                  </small>
                )}
              </label>

              <label className={styles.deadlineField}>
                <span>Дедлайн</span>
                <input
                  min={toLocalDateTimeInput(new Date(openedAt))}
                  type="datetime-local"
                  {...register('deadlineAt', {
                    validate: (value) =>
                      !value ||
                      new Date(value).getTime() > openedAt ||
                      'Дедлайн должен быть в будущем',
                  })}
                />
                <small>Можно оставить без срока</small>
                {errors.deadlineAt && (
                  <small className={styles.fieldError}>
                    {errors.deadlineAt.message}
                  </small>
                )}
              </label>
            </div>
          </section>
        </div>

        <aside className={styles.sidebar}>
          <section className={styles.summaryCard}>
            <span>Будет создано</span>
            <h2>{currentTitle.trim() || 'Новое задание'}</h2>
            <dl>
              <div>
                <dt>Шаблон</dt>
                <dd>
                  {templates.find(({ id }) => id === selectedTemplateId)
                    ?.title ?? 'Не выбран'}
                </dd>
              </div>
              <div>
                <dt>Формат</dt>
                <dd>
                  {currentExecutionMode === 'TEAM'
                    ? 'Командное выполнение'
                    : 'Индивидуальное выполнение'}
                </dd>
              </div>
              <div>
                <dt>Дедлайн</dt>
                <dd>
                  {currentDeadline
                    ? deadlineFormatter.format(new Date(currentDeadline))
                    : 'Без срока'}
                </dd>
              </div>
            </dl>
          </section>

          <section className={styles.submitCard}>
            <div>
              <strong>Проверьте данные</strong>
              <p>
                После создания задание можно будет назначить командам проекта
              </p>
            </div>
            <Button
              disabled={!selectedTemplateId || mutation.isPending}
              type="submit"
              variant="primary"
            >
              {mutation.isPending ? (
                <LoaderCircle className={styles.spinner} size={16} />
              ) : (
                <ArrowRight size={16} />
              )}
              {mutation.isPending ? 'Создаём' : 'Создать задание'}
            </Button>
          </section>
        </aside>
      </form>
    </div>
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
    <header className={styles.sectionHeader}>
      <span>{number}</span>
      <div>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
    </header>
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

function TemplateSkeleton() {
  return (
    <div className={styles.templateSkeleton} aria-busy="true">
      {Array.from({ length: 3 }, (_, index) => (
        <span key={index} />
      ))}
    </div>
  )
}

function toLocalDateTimeInput(date: Date) {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
  return localDate.toISOString().slice(0, 16)
}
