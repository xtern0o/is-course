import { LoaderCircle, Save } from 'lucide-react'
import { useEffect } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Button } from '../../../components/ui/Button'
import type { UpsertTeamPayload } from '../../../entities/team/api/team-api'
import styles from './TeamEditorForm.module.css'

interface TeamEditorFormProps {
  initialValues?: UpsertTeamPayload
  pending?: boolean
  submitLabel: string
  onCancel: () => void
  onChange?: (payload: UpsertTeamPayload) => void
  onSubmit: (payload: UpsertTeamPayload) => void
}

const emptyValues: UpsertTeamPayload = {
  name: '',
  description: null,
}

export function TeamEditorForm({
  initialValues = emptyValues,
  pending = false,
  submitLabel,
  onCancel,
  onChange,
  onSubmit,
}: TeamEditorFormProps) {
  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<UpsertTeamPayload>({ defaultValues: initialValues })

  useEffect(
    () =>
      reset({
        name: initialValues.name,
        description: initialValues.description,
      }),
    [initialValues.description, initialValues.name, reset],
  )

  const values = useWatch({ control })

  useEffect(() => {
    onChange?.({
      name: values.name ?? '',
      description: values.description ?? null,
    })
  }, [onChange, values.description, values.name])

  const submit = handleSubmit((values) => {
    onSubmit({
      name: values.name.trim(),
      description: values.description?.trim() || null,
    })
  })

  return (
    <form className={styles.form} onSubmit={submit}>
      <label className={styles.field}>
        <span>Название</span>
        <input
          autoFocus
          maxLength={255}
          placeholder="Например, команда аналитики"
          {...register('name', {
            required: 'Введите название команды',
            validate: (value) =>
              Boolean(value.trim()) || 'Введите название команды',
          })}
        />
        {errors.name && <small>{errors.name.message}</small>}
      </label>

      <label className={styles.field}>
        <span>Описание</span>
        <textarea
          placeholder="Чем занимается команда и кого она ищет"
          rows={4}
          {...register('description')}
        />
      </label>

      <div className={styles.actions}>
        <Button
          disabled={pending}
          onClick={onCancel}
          type="button"
          variant="ghost"
        >
          Отмена
        </Button>
        <Button disabled={pending} type="submit" variant="primary">
          {pending ? (
            <LoaderCircle className={styles.spinner} size={16} />
          ) : (
            <Save size={16} />
          )}
          {pending ? 'Сохраняем' : submitLabel}
        </Button>
      </div>
    </form>
  )
}
