import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  ArrowRight,
  FileText,
  LoaderCircle,
  RefreshCw,
  Save,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import {
  createTaskTemplate,
  deleteTaskTemplate,
  updateTaskTemplate,
  type TaskParameterPayload,
  type TaskTemplatePayload,
} from '../../entities/task-template/api/task-template-api'
import {
  taskTemplateKeys,
  useTaskTemplate,
} from '../../entities/task-template/api/useTaskTemplates'
import {
  getTaskParameterTypeLabel,
  type TaskTemplate,
} from '../../entities/task-template/model/task-template'
import { useCurrentUser } from '../../entities/user/api/useCurrentUser'
import {
  canManageOwnedResource,
  getUserInitials,
} from '../../entities/user/model/user'
import type { TaskParameterDraft } from '../../features/task-template/model/task-parameter-draft'
import { TaskParameterEditor } from '../../features/task-template/ui/TaskParameterEditor'
import styles from './TaskTemplateEditorPage.module.css'

type TemplateFormValues = Pick<
  TaskTemplatePayload,
  'title' | 'description' | 'expectedResult'
>

const dateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

export function TaskTemplateCreatePage() {
  return <TaskTemplateEditor />
}

export function TaskTemplatePage() {
  const { templateId = '' } = useParams()
  const templateQuery = useTaskTemplate(templateId)

  if (templateQuery.isPending) return <EditorSkeleton />

  if (templateQuery.isError || !templateQuery.data) {
    return (
      <div className={styles.state} role="alert">
        <AlertCircle size={22} />
        <h1>Не удалось открыть шаблон</h1>
        <p>Шаблон не найден или временно недоступен</p>
        <div className={styles.stateActions}>
          <Button
            onClick={() => void templateQuery.refetch()}
            variant="secondary"
          >
            <RefreshCw size={16} />
            Повторить
          </Button>
          <Button asChild variant="ghost">
            <Link to="/task-templates">Вернуться в каталог</Link>
          </Button>
        </div>
      </div>
    )
  }

  return (
    <TaskTemplateEditor
      key={templateQuery.data.id}
      template={templateQuery.data}
    />
  )
}

export function TaskTemplateBreadcrumb() {
  const { templateId = '' } = useParams()
  const templateQuery = useTaskTemplate(templateId)
  return templateQuery.data?.title ?? 'Шаблон'
}

function TaskTemplateEditor({ template }: { template?: TaskTemplate }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const currentUserQuery = useCurrentUser()
  const [confirmingDeletion, setConfirmingDeletion] = useState(false)
  const canEdit =
    !template ||
    canManageOwnedResource(currentUserQuery.data, template.createdBy.id)
  const [parameters, setParameters] = useState<TaskParameterDraft[]>(
    template
      ? template.parameters.map((parameter) => ({
          clientId: parameter.id,
          name: parameter.name,
          description: parameter.description ?? '',
          dataType: parameter.dataType,
          defaultValue: parameter.defaultValue ?? '',
          required: parameter.required,
        }))
      : [],
  )
  const [parameterErrors, setParameterErrors] = useState<
    Record<string, string>
  >({})
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<TemplateFormValues>({
    defaultValues: {
      title: template?.title ?? '',
      description: template?.description ?? '',
      expectedResult: template?.expectedResult ?? '',
    },
  })

  const mutation = useMutation({
    mutationFn: (payload: TaskTemplatePayload) =>
      template
        ? updateTaskTemplate(template.id, payload)
        : createTaskTemplate(payload),
    onSuccess: (savedTemplate) => {
      queryClient.setQueryData(
        taskTemplateKeys.detail(savedTemplate.id),
        savedTemplate,
      )
      void queryClient.invalidateQueries({
        queryKey: taskTemplateKeys.list('available'),
      })
      void queryClient.invalidateQueries({
        queryKey: taskTemplateKeys.list('mine'),
      })

      if (!template) navigate(`/task-templates/${savedTemplate.id}`)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: () => {
      if (!template) throw new Error('Шаблон не загружен')
      return deleteTaskTemplate(template.id)
    },
    onSuccess: () => {
      if (!template) return

      queryClient.removeQueries({
        queryKey: taskTemplateKeys.detail(template.id),
        exact: true,
      })
      void queryClient.invalidateQueries({
        queryKey: taskTemplateKeys.list('available'),
      })
      void queryClient.invalidateQueries({
        queryKey: taskTemplateKeys.list('mine'),
      })
      navigate('/task-templates?scope=mine', { replace: true })
    },
  })

  const onSubmit = handleSubmit((values) => {
    if (!canEdit) return

    const validationErrors = validateParameters(parameters)
    setParameterErrors(validationErrors)
    if (Object.keys(validationErrors).length > 0) return

    mutation.mutate({
      title: values.title.trim(),
      description: nullableText(values.description),
      expectedResult: nullableText(values.expectedResult),
      parameters: parameters.map(toParameterPayload),
    })
  })

  const pageTitle = template
    ? canEdit
      ? 'Редактор шаблона'
      : 'Шаблон задания'
    : 'Новый шаблон'

  if (template && currentUserQuery.isPending) return <EditorSkeleton />
  if (template && !canEdit) return <TaskTemplateView template={template} />

  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}>
        <div>
          <h1>{pageTitle}</h1>
          <p>
            {template
              ? 'Требования к заданию и значения, которые можно настроить для каждой команды'
              : 'Опишите ожидаемый результат и добавьте параметры будущего задания'}
          </p>
        </div>
        <span className={styles.modeBadge}>
          {canEdit ? (template ? 'Редактирование' : 'Создание') : 'Просмотр'}
        </span>
      </header>

      <form className={styles.layout} onSubmit={onSubmit}>
        <div className={styles.mainColumn}>
          <section className={styles.card}>
            <SectionHeader
              description="Название и контекст, который увидит управляющий проекта"
              number="01"
              title="Основа шаблона"
            />

            <div className={styles.formFields}>
              <label>
                <span>Название</span>
                <input
                  disabled={!canEdit}
                  maxLength={255}
                  placeholder="Например, защита прототипа"
                  {...register('title', {
                    required: 'Введите название шаблона',
                    validate: (value) =>
                      Boolean(value.trim()) || 'Введите название шаблона',
                  })}
                />
                {errors.title && (
                  <small className={styles.fieldError}>
                    {errors.title.message}
                  </small>
                )}
              </label>

              <label>
                <span>Описание</span>
                <textarea
                  disabled={!canEdit}
                  placeholder="Когда и для каких задач подходит этот шаблон"
                  rows={4}
                  {...register('description')}
                />
              </label>

              <label>
                <span>Ожидаемый результат</span>
                <textarea
                  disabled={!canEdit}
                  placeholder="Что команда должна подготовить и передать на проверку"
                  rows={4}
                  {...register('expectedResult')}
                />
              </label>
            </div>
          </section>

          <section className={styles.card}>
            <SectionHeader
              description="Индивидуальные значения задаются при назначении задания команде"
              number="02"
              title="Параметры задания"
            />
            <TaskParameterEditor
              disabled={!canEdit || mutation.isPending}
              errors={parameterErrors}
              parameters={parameters}
              onChange={(nextParameters) => {
                setParameters(nextParameters)
                setParameterErrors({})
              }}
            />
          </section>
        </div>

        <aside className={styles.sidebar}>
          {template && (
            <section className={styles.authorCard}>
              <span className={styles.avatar} aria-hidden="true">
                {getUserInitials(template.createdBy)}
              </span>
              <div>
                <small>Автор шаблона</small>
                <strong>{template.createdBy.displayName}</strong>
                <span>
                  Создан {dateFormatter.format(new Date(template.createdAt))}
                </span>
              </div>
            </section>
          )}

          <section className={styles.infoCard}>
            <header>
              <FileText size={17} />
              <strong>Как используются параметры</strong>
            </header>
            <ol>
              <li>
                <span>1</span>
                <p>Шаблон выбирается при создании задания</p>
              </li>
              <li>
                <span>2</span>
                <p>Для каждой команды задаются свои значения</p>
              </li>
              <li>
                <span>3</span>
                <p>Участники видят их вместе с назначением</p>
              </li>
            </ol>
          </section>

          <section className={styles.saveCard}>
            <div>
              <strong>{template ? 'Сохранение изменений' : 'Создание'}</strong>
              <p>
                {template
                  ? 'Используемый в заданиях шаблон изменить нельзя'
                  : 'После создания шаблон появится в общем каталоге'}
              </p>
            </div>
            <Button
              disabled={mutation.isPending}
              type="submit"
              variant="primary"
            >
              {mutation.isPending ? (
                <LoaderCircle className={styles.spinner} size={16} />
              ) : template ? (
                <Save size={16} />
              ) : (
                <ArrowRight size={16} />
              )}
              {mutation.isPending
                ? 'Сохраняем'
                : template
                  ? 'Сохранить шаблон'
                  : 'Создать шаблон'}
            </Button>
          </section>

          {template && canEdit && (
            <DeleteTemplatePanel
              confirming={confirmingDeletion}
              pending={deleteMutation.isPending}
              onCancel={() => setConfirmingDeletion(false)}
              onConfirm={() => deleteMutation.mutate()}
              onSelect={() => setConfirmingDeletion(true)}
            />
          )}
        </aside>
      </form>
    </div>
  )
}

function DeleteTemplatePanel({
  confirming,
  pending,
  onSelect,
  onCancel,
  onConfirm,
}: {
  confirming: boolean
  pending: boolean
  onSelect: () => void
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
    <section className={styles.dangerCard}>
      <div className={styles.dangerHeader}>
        <Trash2 size={17} />
        <div>
          <strong>Удаление шаблона</strong>
          <p>Доступно, пока по шаблону не создано ни одного задания</p>
        </div>
      </div>

      {confirming ? (
        <div className={styles.dangerConfirmation}>
          <p>
            Шаблон и его параметры будут удалены без возможности восстановления.
          </p>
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
              onClick={onConfirm}
              size="small"
              type="button"
              variant="danger"
            >
              {pending ? 'Удаляем...' : 'Удалить'}
            </Button>
          </div>
        </div>
      ) : (
        <Button onClick={onSelect} type="button" variant="danger">
          <Trash2 size={16} />
          Удалить шаблон
        </Button>
      )}
    </section>
  )
}

function TaskTemplateView({ template }: { template: TaskTemplate }) {
  return (
    <div className={styles.page}>
      <header className={styles.viewerHero}>
        <span className={styles.modeBadge}>Шаблон задания</span>
        <h1>{template.title}</h1>
        <div className={styles.viewerMeta}>
          <span className={styles.avatar} aria-hidden="true">
            {getUserInitials(template.createdBy)}
          </span>
          <span>
            <small>Автор</small>
            <strong>{template.createdBy.displayName}</strong>
          </span>
          <time dateTime={template.createdAt}>
            Создан {dateFormatter.format(new Date(template.createdAt))}
          </time>
        </div>
      </header>

      <div className={styles.viewerGrid}>
        <section className={styles.viewerCard}>
          <FileText size={18} />
          <div>
            <h2>Описание</h2>
            <p>{template.description || 'Описание не добавлено'}</p>
          </div>
        </section>
        <section className={styles.viewerCard}>
          <ArrowRight size={18} />
          <div>
            <h2>Ожидаемый результат</h2>
            <p>{template.expectedResult || 'Ожидаемый результат не указан'}</p>
          </div>
        </section>
      </div>

      <section className={styles.viewerParameters}>
        <header>
          <span className={styles.viewerParameterIcon}>
            <SlidersHorizontal size={18} />
          </span>
          <div>
            <h2>Параметры задания</h2>
            <p>Значения настраиваются отдельно для каждой команды</p>
          </div>
          <strong>{template.parameters.length}</strong>
        </header>

        {template.parameters.length > 0 ? (
          <div className={styles.viewerParameterList}>
            {template.parameters.map((parameter) => (
              <article className={styles.viewerParameter} key={parameter.id}>
                <div>
                  <strong>{parameter.name}</strong>
                  <span>
                    {getTaskParameterTypeLabel(parameter.dataType)}
                    {parameter.required
                      ? ' · обязательный'
                      : ' · необязательный'}
                  </span>
                </div>
                {parameter.description && <p>{parameter.description}</p>}
                <span className={styles.viewerDefaultValue}>
                  <small>По умолчанию</small>
                  <strong>{parameter.defaultValue || 'Не задано'}</strong>
                </span>
              </article>
            ))}
          </div>
        ) : (
          <p className={styles.viewerEmpty}>В шаблоне нет параметров</p>
        )}
      </section>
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

function EditorSkeleton() {
  return (
    <div className={styles.skeleton} aria-busy="true">
      <span />
      <div />
      <div />
    </div>
  )
}

function toParameterPayload(
  parameter: TaskParameterDraft,
): TaskParameterPayload {
  return {
    name: parameter.name.trim(),
    description: nullableText(parameter.description),
    dataType: parameter.dataType,
    defaultValue: nullableText(parameter.defaultValue),
    required: parameter.required,
  }
}

function validateParameters(parameters: TaskParameterDraft[]) {
  const errors: Record<string, string> = {}
  const names = new Map<string, string[]>()

  parameters.forEach((parameter) => {
    const normalizedName = parameter.name.trim().toLocaleLowerCase('ru-RU')
    if (!normalizedName) {
      errors[parameter.clientId] = 'Введите название параметра'
    } else {
      names.set(normalizedName, [
        ...(names.get(normalizedName) ?? []),
        parameter.clientId,
      ])
    }

    const defaultValueError = validateDefaultValue(parameter)
    if (defaultValueError) errors[parameter.clientId] = defaultValueError
  })

  names.forEach((clientIds) => {
    if (clientIds.length < 2) return
    clientIds.forEach((clientId) => {
      errors[clientId] = 'Названия параметров не должны повторяться'
    })
  })

  return errors
}

function validateDefaultValue(parameter: TaskParameterDraft) {
  const value = parameter.defaultValue.trim()
  if (!value) return undefined

  switch (parameter.dataType) {
    case 'INTEGER':
      return /^-?\d+$/.test(value)
        ? undefined
        : 'Значение по умолчанию должно быть целым числом'
    case 'DECIMAL':
      return /^-?(?:\d+|\d*[.]\d+)$/.test(value)
        ? undefined
        : 'Используйте десятичное число с точкой, например 2.5'
    case 'BOOLEAN':
      return value === 'true' || value === 'false'
        ? undefined
        : 'Выберите значение «Да» или «Нет»'
    case 'DATE':
      return /^\d{4}-\d{2}-\d{2}$/.test(value)
        ? undefined
        : 'Укажите дату в корректном формате'
    default:
      return undefined
  }
}

function nullableText(value: string | null | undefined) {
  return value?.trim() || null
}
