import type { TaskParameterType } from '../../../entities/task-template/model/task-template'

export interface TaskParameterDraft {
  clientId: string
  name: string
  description: string
  dataType: TaskParameterType
  defaultValue: string
  required: boolean
}

export function createEmptyTaskParameter(): TaskParameterDraft {
  return {
    clientId: crypto.randomUUID(),
    name: '',
    description: '',
    dataType: 'TEXT',
    defaultValue: '',
    required: false,
  }
}
