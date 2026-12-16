import type {
  TaskExecutionMode,
  TaskSummary,
} from '../../task/model/task'
import type { TeamSummary } from '../../team/model/team'

export type AssignmentStatus =
  'ASSIGNED' | 'SUBMITTED' | 'REVISION_REQUIRED' | 'COMPLETED'

export type ParameterType = 'TEXT' | 'INTEGER' | 'DECIMAL' | 'BOOLEAN' | 'DATE'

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
  instructions?: string | null
  status: AssignmentStatus
  completion: AssignmentCompletion | null
  parameterValues: AssignmentParameterValue[]
  assignedAt: string
  completedAt: string | null
}

export interface AssignmentSummary {
  id: string
  projectId: string
  projectName: string
  teamId: string
  teamName: string
  taskId: string
  taskTitle: string
  executionMode: TaskExecutionMode
  status: AssignmentStatus
  deadlineAt: string | null
  assignedAt: string
  completedAt: string | null
}

export interface AssignmentCompletion {
  completed: number
  total: number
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

export function isAssignmentStatus(
  value: string | null,
): value is AssignmentStatus {
  return (
    value === 'ASSIGNED' ||
    value === 'SUBMITTED' ||
    value === 'REVISION_REQUIRED' ||
    value === 'COMPLETED'
  )
}
