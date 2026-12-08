import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { getProjectTasks, getTask } from './task-api'

export const taskKeys = {
  all: ['tasks'] as const,
  project: (projectId: string) =>
    [...taskKeys.all, 'project', projectId] as const,
  projectPreview: (projectId: string) =>
    [...taskKeys.project(projectId), 'preview'] as const,
  projectList: (projectId: string) =>
    [...taskKeys.project(projectId), 'list'] as const,
  detail: (taskId: string) => [...taskKeys.all, 'detail', taskId] as const,
}

export function useProjectTasks(projectId: string, enabled = true) {
  return useQuery({
    queryKey: taskKeys.projectPreview(projectId),
    queryFn: () => getProjectTasks(projectId, 0, 50),
    enabled: enabled && Boolean(projectId),
  })
}

export function useProjectTaskList(projectId: string, enabled = true) {
  return useInfiniteQuery({
    queryKey: taskKeys.projectList(projectId),
    queryFn: ({ pageParam }) => getProjectTasks(projectId, pageParam),
    enabled: enabled && Boolean(projectId),
    initialPageParam: 0,
    getNextPageParam: (lastPage) =>
      lastPage.last ? undefined : lastPage.number + 1,
  })
}

export function useTask(taskId: string, enabled = true) {
  return useQuery({
    queryKey: taskKeys.detail(taskId),
    queryFn: () => getTask(taskId),
    enabled: enabled && Boolean(taskId),
  })
}
