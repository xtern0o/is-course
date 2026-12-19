import type { ContentModeration } from '../../moderation/model/content-moderation'
import type { UserSummary } from '../../user/model/user'

export type ReviewDecision = 'ACCEPTED' | 'REVISION_REQUIRED'

export interface Review {
  id: string
  submissionId: string
  reviewer: UserSummary
  decision: ReviewDecision
  comment: string | null
  reviewedAt: string
  moderation: ContentModeration
}

export interface PendingReviewSubmission {
  id: string
  assignmentId: string
  projectId: string
  projectName: string
  teamId: string
  teamName: string
  taskId: string
  taskTitle: string
  submittedBy: UserSummary
  attemptNumber: number
  submittedAt: string
  attachmentCount: number
  late: boolean
}

export interface ReviewSummary {
  id: string
  submissionId: string
  assignmentId: string
  projectId: string
  projectName: string
  teamId: string
  teamName: string
  taskId: string
  taskTitle: string
  submittedBy: UserSummary
  attemptNumber: number
  decision: ReviewDecision
  reviewedAt: string
}

export interface ReviewSubmissionPayload {
  decision: ReviewDecision
  comment: string | null
}
