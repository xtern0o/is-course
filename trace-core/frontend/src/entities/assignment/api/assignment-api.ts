import { httpClient } from '../../../shared/api/http-client'
import type { SliceResponse } from '../../../shared/api/slice'
import type {
  Assignment,
  AssignmentStatus,
  AssignmentSummary,
} from '../model/assignment'

export const ASSIGNMENT_PAGE_SIZE = 20

export type AssignmentDeadlineFilter = 'all' | 'overdue' | 'week' | 'month'

export interface CurrentUserAssignmentFilters {
  status: AssignmentStatus
  projectId?: string
  deadline: AssignmentDeadlineFilter
}

export interface AssignmentProjectOption {
  id: string
  name: string
}

export interface UpsertAssignmentParameterValuePayload {
  parameterId: string
  value: string
}

export interface UpsertAssignmentPayload {
  parameterValues: UpsertAssignmentParameterValuePayload[]
}

export async function getTeamAssignments(teamId: string, page: number) {
  const response = await httpClient.get<SliceResponse<Assignment>>(
    `/api/assignments/team/${teamId}`,
    {
      params: {
        page,
        size: ASSIGNMENT_PAGE_SIZE,
        sort: 'assignedAt,desc',
      },
    },
  )

  return response.data
}

export async function getAssignment(assignmentId: string) {
  const response = await httpClient.get<Assignment>(
    `/api/assignments/${assignmentId}`,
  )
  return response.data
}

export async function getCurrentUserAssignments(
  filters: CurrentUserAssignmentFilters,
  page: number,
) {
  const response = await httpClient.get<SliceResponse<AssignmentSummary>>(
    '/api/assignments/me',
    {
      params: {
        page,
        size: ASSIGNMENT_PAGE_SIZE,
        statuses: filters.status,
        projectId: filters.projectId,
        deadlineBefore: getDeadlineBefore(filters.deadline),
        sort:
          filters.status === 'COMPLETED'
            ? 'completedAt,desc'
            : 'deadlineAt,asc',
      },
    },
  )

  return response.data
}

export async function getCurrentUserAssignmentProjects() {
  const projects = new Map<string, string>()
  let page = 0
  let last = false

  while (!last) {
    const response = await httpClient.get<SliceResponse<AssignmentSummary>>(
      '/api/assignments/me',
      {
        params: {
          page,
          size: 100,
          sort: 'assignedAt,desc',
        },
      },
    )

    response.data.content.forEach((assignment) => {
      projects.set(assignment.projectId, assignment.projectName)
    })

    last = response.data.last
    page += 1
  }

  return [...projects]
    .map(([id, name]) => ({ id, name }))
    .sort((left, right) => left.name.localeCompare(right.name, 'ru'))
}

export async function getTaskAssignments(taskId: string) {
  const response = await httpClient.get<SliceResponse<Assignment>>(
    `/api/assignments/task/${taskId}`,
    {
      params: {
        page: 0,
        size: 100,
        sort: 'assignedAt,desc',
      },
    },
  )

  return response.data
}

export async function upsertAssignment(
  teamId: string,
  taskId: string,
  payload: UpsertAssignmentPayload,
) {
  const response = await httpClient.put<Assignment>(
    `/api/assignments/team/${teamId}/task/${taskId}`,
    payload,
  )
  return response.data
}

export async function revokeAssignment(assignmentId: string) {
  await httpClient.delete(`/api/assignments/${assignmentId}`)
}

function getDeadlineBefore(filter: AssignmentDeadlineFilter) {
  if (filter === 'all') return undefined

  const deadline = new Date()
  if (filter === 'week') deadline.setDate(deadline.getDate() + 7)
  if (filter === 'month') deadline.setDate(deadline.getDate() + 30)

  return deadline.toISOString()
}
