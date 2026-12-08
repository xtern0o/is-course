import type { UserSummary } from '../../user/model/user'

export type TaskParameterType =
  'TEXT' | 'INTEGER' | 'DECIMAL' | 'BOOLEAN' | 'DATE'

export interface TaskParameter {
  id: string
  name: string
  description: string | null
  dataType: TaskParameterType
  defaultValue: string | null
  required: boolean
}

export interface TaskTemplateSummary {
  id: string
  createdBy: UserSummary
  title: string
  description: string | null
  expectedResult: string | null
  createdAt: string
}

export interface TaskTemplate extends TaskTemplateSummary {
  parameters: TaskParameter[]
}

const parameterTypeLabels: Record<TaskParameterType, string> = {
  TEXT: 'Текст',
  INTEGER: 'Целое число',
  DECIMAL: 'Десятичное число',
  BOOLEAN: 'Да или нет',
  DATE: 'Дата',
}

export function getTaskParameterTypeLabel(type: TaskParameterType) {
  return parameterTypeLabels[type]
}
