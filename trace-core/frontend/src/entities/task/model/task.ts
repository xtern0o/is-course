import type { TaskTemplateSummary } from '../../task-template/model/task-template'
import type { UserSummary } from '../../user/model/user'

export interface TaskSummary {
  id: string
  projectId: string
  templateId: string
  title: string
  deadlineAt: string | null
  createdAt: string
}

export interface Task extends Omit<TaskSummary, 'templateId'> {
  template: TaskTemplateSummary
  createdBy: UserSummary
  instructions: string
}
