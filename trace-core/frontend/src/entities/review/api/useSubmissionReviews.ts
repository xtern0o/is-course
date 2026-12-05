import { useInfiniteQuery } from '@tanstack/react-query'
import { useQueries } from '@tanstack/react-query'
import type { ReviewDecision } from '../model/review'
import {
  getCurrentUserReviews,
  getPendingReviews,
  getSubmissionReview,
} from './review-api'

export const reviewKeys = {
  all: ['reviews'] as const,
  submission: (submissionId: string) =>
    [...reviewKeys.all, 'submission', submissionId] as const,
  pending: () => [...reviewKeys.all, 'pending'] as const,
  history: (decision?: ReviewDecision) =>
    [...reviewKeys.all, 'history', decision ?? 'ALL'] as const,
}

export function useSubmissionReviews(submissionIds: string[]) {
  const queries = useQueries({
    queries: submissionIds.map((submissionId) => ({
      queryKey: reviewKeys.submission(submissionId),
      queryFn: () => getSubmissionReview(submissionId),
      staleTime: 30_000,
    })),
  })

  return new Map(
    submissionIds.map((submissionId, index) => [submissionId, queries[index]]),
  )
}

export function usePendingReviews() {
  return useInfiniteQuery({
    queryKey: reviewKeys.pending(),
    queryFn: ({ pageParam }) => getPendingReviews(pageParam),
    initialPageParam: 0,
    getNextPageParam: (page) => (page.last ? undefined : page.number + 1),
  })
}

export function useCurrentUserReviews(decision?: ReviewDecision) {
  return useInfiniteQuery({
    queryKey: reviewKeys.history(decision),
    queryFn: ({ pageParam }) => getCurrentUserReviews(pageParam, decision),
    initialPageParam: 0,
    getNextPageParam: (page) => (page.last ? undefined : page.number + 1),
  })
}
