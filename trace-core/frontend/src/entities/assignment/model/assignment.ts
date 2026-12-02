import type { TaskSummary } from '../../task/model/task'
import type { TeamSummary } from '../../team/model/team'

export type AssignmentStatus =
  | 'ASSIGNED'
  | 'SUBMITTED'
  | 'REVISION_REQUIRED'
  | 'COMPLETED'

export type ParameterType =
  | 'TEXT'
  | 'INTEGER'
  | 'DECIMAL'
  | 'BOOLEAN'
  | 'DATE'

export interface AssignmentParameterValue {
  parameter: {
    id: string
    name: string
    description: string | null
    dataType: ParameterType
    defaultValue: string | null
    required: boolean
  }
  value: string
}

export interface Assignment {
  id: string
  team: TeamSummary
  task: TaskSummary
  status: AssignmentStatus
  parameterValues: AssignmentParameterValue[]
  assignedAt: string
  completedAt: string | null
}

const assignmentStatusLabels: Record<AssignmentStatus, string> = {
  ASSIGNED: 'Назначено',
  SUBMITTED: 'На проверке',
  REVISION_REQUIRED: 'Требует доработки',
  COMPLETED: 'Завершено',
}

export function getAssignmentStatusLabel(status: AssignmentStatus) {
  return assignmentStatusLabels[status]
}
