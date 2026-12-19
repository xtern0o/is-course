import type { ContentModeration } from '../../moderation/model/content-moderation'
import type { UserSummary } from '../../user/model/user'

export interface DiscussionMessage {
  id: string
  assignmentId: string
  author: UserSummary
  submissionId: string | null
  reviewId: string | null
  content: string | null
  createdAt: string
  moderation: ContentModeration
}

export interface CreateDiscussionMessagePayload {
  content: string
  submissionId?: string
  reviewId?: string
}

export interface UpdateDiscussionMessagePayload {
  content: string
}
