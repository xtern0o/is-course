import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, LoaderCircle } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import {
  createProject,
  type CreateProjectPayload,
  type ProjectMilestonePayload,
} from '../../entities/project/api/project-api'
import { projectKeys } from '../../entities/project/api/useProjectCatalog'
import type { ProjectType } from '../../entities/project/model/project'
import { useCurrentUser } from '../../entities/user/api/useCurrentUser'
import { MilestoneSequenceEditor } from './MilestoneSequenceEditor'
import styles from './ProjectEditorPage.module.css'

type ProjectFormValues = Omit<CreateProjectPayload, 'milestones'>

export function ProjectCreatePage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const currentUserQuery = useCurrentUser()
  const [milestones, setMilestones] = useState<ProjectMilestonePayload[]>([
    { title: '', description: null },
  ])
  const [milestoneError, setMilestoneError] = useState('')
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ProjectFormValues>({
    defaultValues: {
      name: '',
      description: null,
      goal: null,
      type: 'DEVELOPMENT',
    },
  })

  const createMutation = useMutation({
    mutationFn: createProject,
    onSuccess: (project) => {
      queryClient.setQueryData(projectKeys.detail(project.id), project)
      void queryClient.invalidateQueries({
        queryKey: projectKeys.currentUser('managed'),
      })
      navigate(`/projects/${project.id}`)
    },
  })

  const onSubmit = handleSubmit((values) => {
    const preparedMilestones = milestones.map((milestone) => ({
      title: milestone.title.trim(),
      description: nullableText(milestone.description),
    }))

    if (preparedMilestones.some((milestone) => !milestone.title)) {
      setMilestoneError('У каждого этапа должно быть название')
      return
    }

    setMilestoneError('')
    createMutation.mutate({
      ...values,
      name: values.name.trim(),
      description: nullableText(values.description),
      goal: nullableText(values.goal),
      milestones: preparedMilestones,
    })
  })

  const canCreateEducational =
    currentUserQuery.data?.role === 'TEACHER' ||
    currentUserQuery.data?.role === 'ADMIN'

  return (
    <div className={styles.page}>
      <Link className={styles.backLink} to="/projects/managed">
        <ArrowLeft size={15} />К моим проектам
      </Link>

      <header className={styles.pageHeader}>
        <div>
          <h1>Новый проект</h1>
          <p>
            Сначала опишите идею и путь к результату. Команды и задания можно
            добавить после создания.
          </p>
        </div>
        <span className={styles.stepBadge}>Черновик</span>
      </header>

      <form className={styles.layout} onSubmit={onSubmit}>
        <div className={styles.mainColumn}>
          <section className={styles.card}>
            <SectionHeader
              number="01"
              title="Основа проекта"
              description="Название, цель и контекст для будущих участников"
            />

            <div className={styles.formGrid}>
              <label className={styles.fullField}>
                <span>Название</span>
                <input
                  maxLength={255}
                  placeholder="Например, цифровой кампус"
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
                  placeholder="Коротко объясните, над чем предстоит работать"
                  rows={4}
                  {...register('description')}
                />
              </label>

              <label className={styles.fullField}>
                <span>Цель</span>
                <textarea
                  placeholder="Какой результат будет считаться успехом"
                  rows={3}
                  {...register('goal')}
                />
              </label>
            </div>
          </section>

          <section className={styles.card}>
            <SectionHeader
              number="02"
              title="Этапы"
              description="Соберите последовательный план. Его можно изменить, пока проект в черновике"
            />
            <MilestoneSequenceEditor
              disabled={createMutation.isPending}
              items={milestones}
              onChange={(next) => {
                setMilestones(next)
                setMilestoneError('')
              }}
            />
            {milestoneError && (
              <p className={styles.formError}>{milestoneError}</p>
            )}
          </section>
        </div>

        <aside className={styles.sidebar}>
          <section className={styles.card}>
            <SectionHeader
              number="03"
              title="Тип проекта"
              description="Тип нельзя будет изменить после создания"
            />
            <div className={styles.typeOptions}>
              <TypeOption
                description="Практический проект с произвольным составом участников"
                register={register('type')}
                title="Проект развития"
                value="DEVELOPMENT"
              />
              <TypeOption
                description="Учебная работа под управлением преподавателя"
                disabled={!canCreateEducational}
                register={register('type')}
                title="Учебный проект"
                value="EDUCATIONAL"
              />
            </div>
          </section>

          <section className={styles.publishCard}>
            <div className={styles.publishNote}>
              <strong>После создания</strong>
              <p>
                Проект появится в разделе «Управляю» как черновик. Этапы можно
                будет изменить, а команды и задания добавить позже.
              </p>
            </div>
            <Button
              disabled={createMutation.isPending}
              type="submit"
              variant="primary"
            >
              {createMutation.isPending ? (
                <LoaderCircle className={styles.spinner} size={16} />
              ) : (
                <ArrowRight size={16} />
              )}
              {createMutation.isPending ? 'Создаём' : 'Создать проект'}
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
    <div className={styles.sectionHeader}>
      <span>{number}</span>
      <div>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
    </div>
  )
}

function TypeOption({
  value,
  title,
  description,
  register,
  disabled = false,
}: {
  value: ProjectType
  title: string
  description: string
  register: ReturnType<
    ReturnType<typeof useForm<ProjectFormValues>>['register']
  >
  disabled?: boolean
}) {
  return (
    <label className={styles.typeOption}>
      <input disabled={disabled} type="radio" value={value} {...register} />
      <span>
        <strong>{title}</strong>
        <small>{disabled ? 'Доступно преподавателю' : description}</small>
      </span>
    </label>
  )
}

function nullableText(value: string | null | undefined) {
  return value?.trim() || null
}
