import type { ContentModeration } from '../../moderation/model/content-moderation'
import type { UserSummary } from '../../user/model/user'

export interface SubmissionAttachment {
  id: string
  originalName: string
  contentType: string
  sizeBytes: number
  uploadedAt: string
}

export interface Submission {
  id: string
  assignmentId: string
  submittedBy: UserSummary
  attemptNumber: number
  content: string | null
  attachments: SubmissionAttachment[]
  submittedAt: string
  late: boolean
  moderation: ContentModeration
}
