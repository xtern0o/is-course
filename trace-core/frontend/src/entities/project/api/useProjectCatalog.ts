import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import {
  getCurrentUserProjects,
  getProject,
  getProjectCatalog,
  getProjectProgress,
  type CurrentUserProjectScope,
  type ProjectCatalogFilters,
} from './project-api'

export const projectKeys = {
  all: ['projects'] as const,
  catalog: (filters: ProjectCatalogFilters) =>
    [...projectKeys.all, 'catalog', filters] as const,
  currentUser: (scope: CurrentUserProjectScope) =>
    [...projectKeys.all, 'current-user', scope] as const,
  detail: (projectId: string) =>
    [...projectKeys.all, 'detail', projectId] as const,
  progress: (projectId: string) =>
    [...projectKeys.all, 'progress', projectId] as const,
}

export function useCurrentUserProjects(scope: CurrentUserProjectScope) {
  return useInfiniteQuery({
    queryKey: projectKeys.currentUser(scope),
    queryFn: ({ pageParam }) => getCurrentUserProjects(scope, pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage) =>
      lastPage.last ? undefined : lastPage.number + 1,
  })
}

export function useProject(projectId: string, enabled = true) {
  return useQuery({
    queryKey: projectKeys.detail(projectId),
    queryFn: () => getProject(projectId),
    enabled: enabled && Boolean(projectId),
  })
}

export function useProjectProgress(projectId: string, enabled = true) {
  return useQuery({
    queryKey: projectKeys.progress(projectId),
    queryFn: () => getProjectProgress(projectId),
    enabled: enabled && Boolean(projectId),
  })
}

export function useProjectCatalog(filters: ProjectCatalogFilters) {
  return useInfiniteQuery({
    queryKey: projectKeys.catalog(filters),
    queryFn: ({ pageParam }) => getProjectCatalog(filters, pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage) =>
      lastPage.last ? undefined : lastPage.number + 1,
  })
}
