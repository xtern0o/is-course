import { useQuery } from '@tanstack/react-query'
import { getProjectTasks } from './task-api'

export const taskKeys = {
  all: ['tasks'] as const,
  project: (projectId: string) =>
    [...taskKeys.all, 'project', projectId] as const,
}

export function useProjectTasks(projectId: string, enabled = true) {
  return useQuery({
    queryKey: taskKeys.project(projectId),
    queryFn: () => getProjectTasks(projectId),
    enabled: enabled && Boolean(projectId),
  })
}
