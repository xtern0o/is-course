import type { UserSummary } from '../../user/model/user'

export type ContentModerationStatus = 'VISIBLE' | 'BLOCKED'

export interface ContentModeration {
  status: ContentModerationStatus
  reason: string | null
  moderatedBy: UserSummary | null
  moderatedAt: string | null
}

export interface UpdateContentModerationPayload {
  blocked: boolean
  reason: string | null
}
