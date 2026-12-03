import { Plus, Trash2 } from 'lucide-react'
import { Button } from '../../../components/ui/Button'
import {
  getTaskParameterTypeLabel,
  type TaskParameterType,
} from '../../../entities/task-template/model/task-template'
import {
  createEmptyTaskParameter,
  type TaskParameterDraft,
} from '../model/task-parameter-draft'
import styles from './TaskParameterEditor.module.css'

const parameterTypes: TaskParameterType[] = [
  'TEXT',
  'INTEGER',
  'DECIMAL',
  'BOOLEAN',
  'DATE',
]

export function TaskParameterEditor({
  parameters,
  errors = {},
  disabled = false,
  onChange,
}: {
  parameters: TaskParameterDraft[]
  errors?: Record<string, string>
  disabled?: boolean
  onChange: (parameters: TaskParameterDraft[]) => void
}) {
  const update = <K extends keyof TaskParameterDraft>(
    index: number,
    field: K,
    value: TaskParameterDraft[K],
  ) => {
    onChange(
      parameters.map((parameter, parameterIndex) =>
        parameterIndex === index ? { ...parameter, [field]: value } : parameter,
      ),
    )
  }

  const changeType = (index: number, dataType: TaskParameterType) => {
    onChange(
      parameters.map((parameter, parameterIndex) =>
        parameterIndex === index
          ? { ...parameter, dataType, defaultValue: '' }
          : parameter,
      ),
    )
  }

  return (
    <div className={styles.editor}>
      {parameters.length === 0 && (
        <div className={styles.empty}>
          <strong>Параметров пока нет</strong>
          <p>
            Добавьте их, если управляющий должен задавать отдельные значения для
            каждой команды
          </p>
        </div>
      )}

      <div className={styles.list}>
        {parameters.map((parameter, index) => (
          <article className={styles.parameter} key={parameter.clientId}>
            <header className={styles.parameterHeader}>
              <div>
                <span>{String(index + 1).padStart(2, '0')}</span>
                <div>
                  <strong>{parameter.name.trim() || 'Новый параметр'}</strong>
                  <small>{getTaskParameterTypeLabel(parameter.dataType)}</small>
                </div>
              </div>
              {!disabled && (
                <Button
                  aria-label="Удалить параметр"
                  className={styles.deleteButton}
                  onClick={() =>
                    onChange(
                      parameters.filter(
                        ({ clientId }) => clientId !== parameter.clientId,
                      ),
                    )
                  }
                  size="icon"
                  type="button"
                  variant="ghost"
                >
                  <Trash2 size={16} />
                </Button>
              )}
            </header>

            <div className={styles.fields}>
              <label>
                <span>Название</span>
                <input
                  disabled={disabled}
                  maxLength={100}
                  onChange={(event) =>
                    update(index, 'name', event.target.value)
                  }
                  placeholder="Например, вариант задания"
                  type="text"
                  value={parameter.name}
                />
              </label>

              <label>
                <span>Тип значения</span>
                <select
                  disabled={disabled}
                  onChange={(event) =>
                    changeType(index, event.target.value as TaskParameterType)
                  }
                  value={parameter.dataType}
                >
                  {parameterTypes.map((type) => (
                    <option key={type} value={type}>
                      {getTaskParameterTypeLabel(type)}
                    </option>
                  ))}
                </select>
              </label>

              <label className={styles.fullField}>
                <span>Описание</span>
                <textarea
                  disabled={disabled}
                  onChange={(event) =>
                    update(index, 'description', event.target.value)
                  }
                  placeholder="Что означает параметр и как выбрать значение"
                  rows={2}
                  value={parameter.description}
                />
              </label>

              <label>
                <span>Значение по умолчанию</span>
                <DefaultValueField
                  disabled={disabled}
                  parameter={parameter}
                  onChange={(value) => update(index, 'defaultValue', value)}
                />
              </label>

              <label className={styles.requiredField}>
                <input
                  checked={parameter.required}
                  disabled={disabled}
                  onChange={(event) =>
                    update(index, 'required', event.target.checked)
                  }
                  type="checkbox"
                />
                <span>
                  <strong>Обязательный параметр</strong>
                  <small>Значение потребуется при назначении задания</small>
                </span>
              </label>
            </div>

            {errors[parameter.clientId] && (
              <p className={styles.error}>{errors[parameter.clientId]}</p>
            )}
          </article>
        ))}
      </div>

      {!disabled && (
        <button
          className={styles.addButton}
          onClick={() => onChange([...parameters, createEmptyTaskParameter()])}
          type="button"
        >
          <span aria-hidden="true">
            <Plus size={17} />
          </span>
          <span>
            <strong>Добавить параметр</strong>
            <small>Тип и значение по умолчанию можно изменить</small>
          </span>
        </button>
      )}
    </div>
  )
}

function DefaultValueField({
  parameter,
  disabled,
  onChange,
}: {
  parameter: TaskParameterDraft
  disabled: boolean
  onChange: (value: string) => void
}) {
  if (parameter.dataType === 'BOOLEAN') {
    return (
      <select
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        value={parameter.defaultValue}
      >
        <option value="">Не задано</option>
        <option value="true">Да</option>
        <option value="false">Нет</option>
      </select>
    )
  }

  return (
    <input
      disabled={disabled}
      inputMode={
        parameter.dataType === 'INTEGER' || parameter.dataType === 'DECIMAL'
          ? 'decimal'
          : undefined
      }
      onChange={(event) => onChange(event.target.value)}
      placeholder={getDefaultValuePlaceholder(parameter.dataType)}
      type={parameter.dataType === 'DATE' ? 'date' : 'text'}
      value={parameter.defaultValue}
    />
  )
}

function getDefaultValuePlaceholder(type: TaskParameterType) {
  switch (type) {
    case 'INTEGER':
      return 'Например, 3'
    case 'DECIMAL':
      return 'Например, 2.5'
    case 'TEXT':
      return 'Можно оставить пустым'
    default:
      return ''
  }
}
