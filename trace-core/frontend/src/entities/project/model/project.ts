import type { UserSummary } from '../../user/model/user'

export type ProjectType = 'EDUCATIONAL' | 'DEVELOPMENT'
export type ProjectStatus = 'DRAFT' | 'ACTIVE' | 'COMPLETED' | 'ARCHIVED'

export interface ProjectSummary {
  id: string
  name: string
  description: string | null
  type: ProjectType
  status: ProjectStatus
  createdAt: string
}

export interface Project extends ProjectSummary {
  goal: string | null
  manager: UserSummary
  completedAt: string | null
}

export interface ProjectMilestone {
  id: string
  projectId: string
  title: string
  description: string | null
  position: number
  completed: boolean
  completedAt: string | null
  createdAt: string
}

export interface ProjectProgress {
  completedCount: number
  totalCount: number
  progressPercent: number
  currentMilestone: ProjectMilestone | null
  milestones: ProjectMilestone[]
}

const projectTypeLabels: Record<ProjectType, string> = {
  EDUCATIONAL: 'Учебный',
  DEVELOPMENT: 'Развитие',
}

const projectStatusLabels: Record<ProjectStatus, string> = {
  DRAFT: 'Черновик',
  ACTIVE: 'Активный',
  COMPLETED: 'Завершён',
  ARCHIVED: 'В архиве',
}

export function getProjectTypeLabel(type: ProjectType) {
  return projectTypeLabels[type]
}

export function getProjectStatusLabel(status: ProjectStatus) {
  return projectStatusLabels[status]
}

export function isProjectType(value: string | null): value is ProjectType {
  return value === 'EDUCATIONAL' || value === 'DEVELOPMENT'
}
