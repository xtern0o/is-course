import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  ChevronRight,
  LoaderCircle,
  Save,
  SlidersHorizontal,
  Trash2,
  X,
  UsersRound,
} from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { Button } from '../../../components/ui/Button'
import {
  getTaskAssignments,
  revokeAssignment,
  upsertAssignment,
  type UpsertAssignmentPayload,
} from '../../../entities/assignment/api/assignment-api'
import {
  assignmentKeys,
  useTaskAssignments,
} from '../../../entities/assignment/api/useTeamAssignments'
import type { Assignment } from '../../../entities/assignment/model/assignment'
import { AssignmentStatusBadge } from '../../../entities/assignment/ui/AssignmentStatusBadge'
import { useTaskTemplate } from '../../../entities/task-template/api/useTaskTemplates'
import {
  getTaskParameterTypeLabel,
  type TaskParameter,
} from '../../../entities/task-template/model/task-template'
import { useProjectTeams } from '../../../entities/team/api/useProjectTeams'
import type { TeamSummary } from '../../../entities/team/model/team'
import { cn } from '../../../shared/lib/cn'
import styles from './TaskAssignmentsPanel.module.css'

interface TaskAssignmentsPanelProps {
  taskId: string
  projectId: string
  templateId: string
  editable: boolean
  canRevoke?: boolean
}

export function TaskAssignmentsPanel({
  taskId,
  projectId,
  templateId,
  editable,
  canRevoke = editable,
}: TaskAssignmentsPanelProps) {
  const queryClient = useQueryClient()
  const teamsQuery = useProjectTeams(projectId)
  const assignmentsQuery = useTaskAssignments(taskId)
  const templateQuery = useTaskTemplate(templateId)
  const [selectedTeamId, setSelectedTeamId] = useState<string>()

  const teams = teamsQuery.data?.pages.flatMap(({ content }) => content)
  const assignments = assignmentsQuery.data?.content
  const assignmentsByTeamId = useMemo(
    () =>
      new Map(
        assignments?.map((assignment) => [assignment.team.id, assignment]),
      ),
    [assignments],
  )
  const activeTeamId = selectedTeamId ?? teams?.[0]?.id
  const selectedTeam = teams?.find(({ id }) => id === activeTeamId)
  const selectedAssignment = activeTeamId
    ? assignmentsByTeamId.get(activeTeamId)
    : undefined

  const upsertMutation = useMutation({
    mutationFn: ({
      teamId,
      payload,
    }: {
      teamId: string
      payload: UpsertAssignmentPayload
    }) => upsertAssignment(teamId, taskId, payload),
    onSuccess: async (assignment) => {
      const taskKey = assignmentKeys.task(taskId)
      await queryClient.cancelQueries({ queryKey: taskKey })
      queryClient.setQueryData<Awaited<ReturnType<typeof getTaskAssignments>>>(
        taskKey,
        (current) => {
          if (!current) return current
          const exists = current.content.some(({ id }) => id === assignment.id)
          return {
            ...current,
            content: exists
              ? current.content.map((item) =>
                  item.id === assignment.id ? assignment : item,
                )
              : [assignment, ...current.content],
          }
        },
      )
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: taskKey }),
        queryClient.invalidateQueries({
          queryKey: assignmentKeys.team(assignment.team.id),
        }),
      ])
    },
  })

  const revokeMutation = useMutation({
    mutationFn: revokeAssignment,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: assignmentKeys.all }),
  })

  const loading =
    teamsQuery.isPending ||
    assignmentsQuery.isPending ||
    templateQuery.isPending
  const failed =
    teamsQuery.isLoadingError ||
    assignmentsQuery.isLoadingError ||
    templateQuery.isLoadingError

  return (
    <section className={styles.panel}>
      <header className={styles.header}>
        <div>
          <span className={styles.eyebrow}>Выполнение по командам</span>
          <h2>Назначения и параметры</h2>
          <p>Выберите команду и задайте значения из шаблона задания</p>
        </div>
        <span className={styles.counter}>
          {assignments?.length ?? 0} из {teams?.length ?? 0}
        </span>
      </header>

      {loading && (
        <div className={styles.state} aria-live="polite">
          <LoaderCircle className={styles.spinner} size={19} />
          Загружаем команды и параметры
        </div>
      )}

      {failed && !loading && (
        <div className={styles.state} role="alert">
          <AlertCircle size={20} />
          Не удалось загрузить назначения
        </div>
      )}

      {!loading && !failed && teams?.length === 0 && (
        <div className={styles.state}>
          <UsersRound size={21} />
          <strong>В проекте пока нет команд</strong>
          <span>Создайте команду, прежде чем назначать задание</span>
        </div>
      )}

      {!loading && !failed && teams && teams.length > 0 && (
        <div className={styles.workspace}>
          <div className={styles.teamList}>
            {teams.map((team) => {
              const assignment = assignmentsByTeamId.get(team.id)
              return (
                <button
                  className={cn(
                    styles.team,
                    team.id === activeTeamId && styles.activeTeam,
                  )}
                  key={team.id}
                  onClick={() => setSelectedTeamId(team.id)}
                  type="button"
                >
                  <span className={styles.teamMark} aria-hidden="true">
                    {team.name.slice(0, 1).toUpperCase()}
                  </span>
                  <span className={styles.teamMain}>
                    <strong>{team.name}</strong>
                    <span>
                      {assignment?.completion
                        ? getCompletionLabel(
                            assignment.completion.completed,
                            assignment.completion.total,
                          )
                        : assignment
                          ? 'Задание назначено'
                          : 'Не назначено'}
                    </span>
                  </span>
                  {assignment && (
                    <AssignmentStatusBadge status={assignment.status} />
                  )}
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              )
            })}

            {teamsQuery.hasNextPage && (
              <Button
                className={styles.loadMore}
                disabled={teamsQuery.isFetchingNextPage}
                onClick={() => void teamsQuery.fetchNextPage()}
                variant="ghost"
              >
                {teamsQuery.isFetchingNextPage ? 'Загружаем' : 'Ещё команды'}
              </Button>
            )}
          </div>

          {selectedTeam && templateQuery.data && (
            <AssignmentEditor
              assignment={selectedAssignment}
              editable={editable}
              canRevoke={canRevoke}
              key={`${selectedTeam.id}:${selectedAssignment?.id ?? 'new'}`}
              parameters={templateQuery.data.parameters}
              pending={upsertMutation.isPending || revokeMutation.isPending}
              team={selectedTeam}
              onRevoke={() => {
                if (selectedAssignment) {
                  revokeMutation.mutate(selectedAssignment.id)
                }
              }}
              onSubmit={(payload) =>
                upsertMutation.mutateAsync({ teamId: selectedTeam.id, payload })
              }
            />
          )}
        </div>
      )}
    </section>
  )
}

function AssignmentEditor({
  team,
  assignment,
  parameters,
  editable,
  canRevoke,
  pending,
  onSubmit,
  onRevoke,
}: {
  team: TeamSummary
  assignment?: Assignment
  parameters: TaskParameter[]
  editable: boolean
  canRevoke: boolean
  pending: boolean
  onSubmit: (payload: UpsertAssignmentPayload) => Promise<Assignment>
  onRevoke: () => void
}) {
  const [draft, setDraft] = useState<Record<string, string>>({})
  const savedValues = Object.fromEntries(
    parameters.map((parameter) => [
      parameter.id,
      assignment?.parameterValues.find(
        ({ parameter: assignedParameter }) =>
          assignedParameter.id === parameter.id,
      )?.value ??
        parameter.defaultValue ??
        '',
    ]),
  )
  const [validationError, setValidationError] = useState<string>()
  const [confirmingRevoke, setConfirmingRevoke] = useState(false)
  const locked = Boolean(assignment && assignment.status !== 'ASSIGNED')
  const canEdit = editable && !locked
  const values = locked ? savedValues : { ...savedValues, ...draft }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const missingParameter = parameters.find(
      (parameter) => parameter.required && !values[parameter.id]?.trim(),
    )

    if (missingParameter) {
      setValidationError(`Укажите значение «${missingParameter.name}»`)
      return
    }

    setValidationError(undefined)
    void onSubmit({
      parameterValues: parameters.flatMap((parameter) => {
        const value = values[parameter.id]?.trim()
        return value ? [{ parameterId: parameter.id, value }] : []
      }),
    }).then(
      () => setDraft({}),
      // Общий обработчик мутаций покажет ошибку, черновик остаётся в форме.
      () => {},
    )
  }

  return (
    <form className={styles.editor} onSubmit={submit}>
      <header className={styles.editorHeader}>
        <span className={styles.editorIcon}>
          <SlidersHorizontal size={17} />
        </span>
        <div>
          <small>
            {assignment ? 'Настройка назначения' : 'Новое назначение'}
          </small>
          <h3>{team.name}</h3>
        </div>
        {assignment && <AssignmentStatusBadge status={assignment.status} />}
      </header>

      {assignment?.completion && (
        <div className={styles.completion}>
          <div>
            <span>Выполнение команды</span>
            <strong>
              {assignment.completion.completed} из {assignment.completion.total}
            </strong>
          </div>
          <span className={styles.completionTrack} aria-hidden="true">
            <span
              style={{
                width: `${getCompletionPercent(assignment.completion.completed, assignment.completion.total)}%`,
              }}
            />
          </span>
        </div>
      )}

      {locked && (
        <p className={styles.notice}>
          Параметры нельзя изменить после первой сдачи
        </p>
      )}

      {parameters.length === 0 ? (
        <div className={styles.noParameters}>
          <strong>Индивидуальных параметров нет</strong>
          <span>Команда получит общие инструкции задания</span>
        </div>
      ) : (
        <div className={styles.fields}>
          {parameters.map((parameter) => (
            <label className={styles.field} key={parameter.id}>
              <span className={styles.fieldHeading}>
                <strong>{parameter.name}</strong>
                <small>{getTaskParameterTypeLabel(parameter.dataType)}</small>
              </span>
              {parameter.description && <p>{parameter.description}</p>}
              <ParameterInput
                disabled={!canEdit || pending}
                parameter={parameter}
                value={values[parameter.id] ?? ''}
                onChange={(value) => {
                  setDraft((current) => {
                    const next = { ...current }
                    if (value === savedValues[parameter.id]) {
                      delete next[parameter.id]
                    } else {
                      next[parameter.id] = value
                    }
                    return next
                  })
                  setValidationError(undefined)
                }}
              />
              <span className={styles.fieldHint}>
                {parameter.required
                  ? 'Обязательный параметр'
                  : 'Можно не указывать'}
                {parameter.defaultValue &&
                  ` · по умолчанию: ${parameter.defaultValue}`}
              </span>
            </label>
          ))}
        </div>
      )}

      {validationError && (
        <p className={styles.validationError} role="alert">
          {validationError}
        </p>
      )}

      {confirmingRevoke && assignment && (
        <div className={styles.revokeConfirmation} role="alert">
          <div>
            <strong>Отозвать назначение?</strong>
            <span>Команда больше не увидит это задание</span>
          </div>
          <Button
            disabled={pending}
            onClick={onRevoke}
            size="small"
            type="button"
            variant="danger"
          >
            {pending && <LoaderCircle className={styles.spinner} size={15} />}
            Подтвердить
          </Button>
          <Button
            aria-label="Отменить отзыв назначения"
            disabled={pending}
            onClick={() => setConfirmingRevoke(false)}
            size="icon"
            type="button"
            variant="ghost"
          >
            <X size={16} />
          </Button>
        </div>
      )}

      <footer className={styles.editorFooter}>
        {!editable && <span>Параметры доступны только для просмотра</span>}
        {assignment && !locked && canRevoke && (
          <Button
            className={styles.revokeButton}
            disabled={pending}
            onClick={() => setConfirmingRevoke(true)}
            type="button"
            variant="danger"
          >
            <Trash2 size={16} />
            Отозвать назначение
          </Button>
        )}
        <Button disabled={!canEdit || pending} type="submit" variant="primary">
          {pending ? (
            <LoaderCircle className={styles.spinner} size={16} />
          ) : (
            <Save size={16} />
          )}
          {assignment ? 'Сохранить параметры' : 'Назначить команде'}
        </Button>
      </footer>
    </form>
  )
}

function getCompletionPercent(completed: number, total: number) {
  if (total === 0) return 0
  return Math.round((completed / total) * 100)
}

function getCompletionLabel(completed: number, total: number) {
  return total === 0
    ? 'В команде нет участников'
    : `${completed} из ${total} выполнили`
}

function ParameterInput({
  parameter,
  value,
  disabled,
  onChange,
}: {
  parameter: TaskParameter
  value: string
  disabled: boolean
  onChange: (value: string) => void
}) {
  if (parameter.dataType === 'BOOLEAN') {
    return (
      <select
        disabled={disabled}
        required={parameter.required}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option disabled={parameter.required} value="">
          {parameter.required ? 'Выберите значение' : 'Не указано'}
        </option>
        <option value="true">Да</option>
        <option value="false">Нет</option>
      </select>
    )
  }

  const inputType =
    parameter.dataType === 'DATE'
      ? 'date'
      : parameter.dataType === 'TEXT'
        ? 'text'
        : 'number'

  return (
    <input
      disabled={disabled}
      required={parameter.required}
      step={parameter.dataType === 'DECIMAL' ? 'any' : undefined}
      type={inputType}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  )
}
