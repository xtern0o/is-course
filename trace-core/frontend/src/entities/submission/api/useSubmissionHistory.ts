import { useInfiniteQuery } from '@tanstack/react-query'
import { getSubmissionHistory } from './submission-api'

export const submissionKeys = {
  all: ['submissions'] as const,
  history: (assignmentId: string) =>
    [...submissionKeys.all, 'history', assignmentId] as const,
}

export function useSubmissionHistory(assignmentId: string, enabled = true) {
  return useInfiniteQuery({
    queryKey: submissionKeys.history(assignmentId),
    queryFn: ({ pageParam }) => getSubmissionHistory(assignmentId, pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage) =>
      lastPage.last ? undefined : lastPage.number + 1,
    enabled: enabled && Boolean(assignmentId),
  })
}
