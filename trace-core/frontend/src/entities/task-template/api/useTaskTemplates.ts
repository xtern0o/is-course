import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import {
  getTaskTemplate,
  getTaskTemplates,
  type TaskTemplateScope,
} from './task-template-api'

export const taskTemplateKeys = {
  all: ['task-templates'] as const,
  list: (scope: TaskTemplateScope) =>
    [...taskTemplateKeys.all, 'list', scope] as const,
  detail: (templateId: string) =>
    [...taskTemplateKeys.all, 'detail', templateId] as const,
}

export function useTaskTemplates(scope: TaskTemplateScope) {
  return useInfiniteQuery({
    queryKey: taskTemplateKeys.list(scope),
    queryFn: ({ pageParam }) => getTaskTemplates(scope, pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage) =>
      lastPage.last ? undefined : lastPage.number + 1,
  })
}

export function useTaskTemplate(templateId: string, enabled = true) {
  return useQuery({
    queryKey: taskTemplateKeys.detail(templateId),
    queryFn: () => getTaskTemplate(templateId),
    enabled: enabled && Boolean(templateId),
  })
}
