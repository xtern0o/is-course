import { httpClient } from '../../../shared/api/http-client'
import type { UpdateContentModerationPayload } from '../../moderation/model/content-moderation'
import type { SliceResponse } from '../../../shared/api/slice'
import type {
  PendingReviewSubmission,
  Review,
  ReviewDecision,
  ReviewSubmissionPayload,
  ReviewSummary,
} from '../model/review'

export async function getSubmissionReview(submissionId: string) {
  const response = await httpClient.get<Review | null>(
    `/api/reviews/submission/${submissionId}`,
    {
      validateStatus: (status) => status === 200 || status === 404,
    },
  )

  return response.status === 404 ? null : response.data
}

export async function getPendingReviews(page: number) {
  const response = await httpClient.get<SliceResponse<PendingReviewSubmission>>(
    '/api/submissions/pending-review',
    {
      params: {
        page,
        size: 20,
        sort: 'submittedAt,asc',
      },
    },
  )

  return response.data
}

export async function getCurrentUserReviews(
  page: number,
  decision?: ReviewDecision,
) {
  const response = await httpClient.get<SliceResponse<ReviewSummary>>(
    '/api/reviews/me',
    {
      params: {
        page,
        size: 20,
        sort: 'reviewedAt,desc',
        decision,
      },
    },
  )

  return response.data
}

export async function updateReviewModeration(
  id: string,
  payload: UpdateContentModerationPayload,
) {
  const response = await httpClient.put<Review>(
    `/api/reviews/${id}/moderation`,
    payload,
  )
  return response.data
}

export async function reviewSubmission(
  submissionId: string,
  payload: ReviewSubmissionPayload,
) {
  const response = await httpClient.post<Review>(
    `/api/reviews/submission/${submissionId}`,
    payload,
  )

  return response.data
}
