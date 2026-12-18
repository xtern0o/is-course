import { httpClient } from '../../../shared/api/http-client'
import type { SliceResponse } from '../../../shared/api/slice'
import type {
  Project,
  ProjectMilestone,
  ProjectProgress,
  ProjectSummary,
  ProjectType,
} from '../model/project'

export type ProjectCatalogSort = 'createdAt,desc' | 'createdAt,asc' | 'name,asc'

export interface ProjectCatalogFilters {
  query: string
  type?: ProjectType
  sort: ProjectCatalogSort
}

export type CurrentUserProjectScope = 'participating' | 'managed'

export interface ProjectMilestonePayload {
  title: string
  description: string | null
}

export interface CreateProjectPayload {
  name: string
  description: string | null
  goal: string | null
  type: ProjectType
  milestones: ProjectMilestonePayload[]
}

export type UpdateProjectPayload = Pick<
  CreateProjectPayload,
  'name' | 'description' | 'goal'
>

const PAGE_SIZE = 12

export async function getProjectCatalog(
  filters: ProjectCatalogFilters,
  page: number,
) {
  const response = await httpClient.get<SliceResponse<ProjectSummary>>(
    '/api/projects',
    {
      params: {
        page,
        size: PAGE_SIZE,
        sort: filters.sort,
        query: filters.query || undefined,
        type: filters.type,
      },
    },
  )

  return response.data
}

export async function getCurrentUserProjects(
  scope: CurrentUserProjectScope,
  page: number,
) {
  const response = await httpClient.get<SliceResponse<ProjectSummary>>(
    `/api/projects/me/${scope}`,
    {
      params: {
        page,
        size: PAGE_SIZE,
        sort: 'createdAt,desc',
      },
    },
  )

  return response.data
}

export async function getProject(projectId: string) {
  const response = await httpClient.get<Project>(`/api/projects/${projectId}`)
  return response.data
}

export async function getProjectProgress(projectId: string) {
  const response = await httpClient.get<ProjectProgress>(
    `/api/project-milestones/project/${projectId}/progress`,
  )
  return response.data
}

export async function createProject(payload: CreateProjectPayload) {
  const response = await httpClient.post<Project>('/api/projects', payload)
  return response.data
}

export async function updateProject(
  projectId: string,
  payload: UpdateProjectPayload,
) {
  const response = await httpClient.put<Project>(
    `/api/projects/${projectId}`,
    payload,
  )
  return response.data
}

async function changeProjectStatus(projectId: string, action: string) {
  const response = await httpClient.patch<Project>(
    `/api/projects/${projectId}/${action}`,
  )
  return response.data
}

export const activateProject = (projectId: string) =>
  changeProjectStatus(projectId, 'activate')

export const completeProject = (projectId: string) =>
  changeProjectStatus(projectId, 'complete')

export const archiveProject = (projectId: string) =>
  changeProjectStatus(projectId, 'archive')

export async function deleteProject(projectId: string) {
  await httpClient.delete(`/api/projects/${projectId}`)
}

export async function replaceProjectMilestones(
  projectId: string,
  milestones: ProjectMilestonePayload[],
) {
  const response = await httpClient.put<ProjectMilestone[]>(
    `/api/project-milestones/project/${projectId}`,
    { milestones },
  )
  return response.data
}

export async function createProjectMilestone(
  projectId: string,
  payload: ProjectMilestonePayload,
) {
  const response = await httpClient.post<ProjectMilestone>(
    `/api/project-milestones/project/${projectId}`,
    payload,
  )
  return response.data
}

export async function updateProjectMilestone(
  milestoneId: string,
  payload: ProjectMilestonePayload,
) {
  const response = await httpClient.put<ProjectMilestone>(
    `/api/project-milestones/${milestoneId}`,
    payload,
  )
  return response.data
}

export async function setProjectMilestoneCompletion(
  milestoneId: string,
  completed: boolean,
) {
  const response = await httpClient.patch<ProjectMilestone>(
    `/api/project-milestones/${milestoneId}/completion`,
    undefined,
    { params: { completed } },
  )
  return response.data
}

export async function deleteProjectMilestone(milestoneId: string) {
  await httpClient.delete(`/api/project-milestones/${milestoneId}`)
}

export async function reorderProjectMilestones(
  projectId: string,
  milestoneIds: string[],
) {
  const response = await httpClient.put<ProjectMilestone[]>(
    `/api/project-milestones/project/${projectId}/order`,
    { milestoneIds },
  )
  return response.data
}
