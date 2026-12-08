import { useInfiniteQuery } from '@tanstack/react-query'
import { getDiscussionMessages } from './discussion-api'

export const discussionKeys = {
  all: ['discussion-messages'] as const,
  assignment: (assignmentId: string) =>
    [...discussionKeys.all, 'assignment', assignmentId] as const,
}

export function useDiscussionMessages(assignmentId: string) {
  return useInfiniteQuery({
    queryKey: discussionKeys.assignment(assignmentId),
    queryFn: ({ pageParam }) => getDiscussionMessages(assignmentId, pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage) =>
      lastPage.last ? undefined : lastPage.number + 1,
    enabled: Boolean(assignmentId),
  })
}
