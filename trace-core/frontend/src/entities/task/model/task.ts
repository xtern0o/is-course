import type { TaskTemplateSummary } from '../../task-template/model/task-template'
import type { UserSummary } from '../../user/model/user'

export type TaskExecutionMode = 'TEAM' | 'INDIVIDUAL'

export interface TaskSummary {
  id: string
  projectId: string
  templateId: string
  title: string
  deadlineAt: string | null
  executionMode: TaskExecutionMode
  createdAt: string
}

export interface Task extends Omit<TaskSummary, 'templateId'> {
  template: TaskTemplateSummary
  createdBy: UserSummary
  instructions: string
}
