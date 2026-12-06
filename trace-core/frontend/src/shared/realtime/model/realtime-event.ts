export type RealtimeEventType =
  | 'ASSIGNMENT_CHANGED'
  | 'DISCUSSION_CHANGED'
  | 'SUBMISSIONS_CHANGED'
  | 'REVIEW_CHANGED'
  | 'ANNOUNCEMENTS_CHANGED'
  | 'TEAM_APPLICATIONS_CHANGED'
  | 'TEAM_MEMBERS_CHANGED'
  | 'MILESTONES_CHANGED'

export type RealtimeScope = 'USER' | 'PROJECT' | 'ASSIGNMENT'

export interface RealtimeEvent {
  type: RealtimeEventType
  scope: RealtimeScope
  scopeId: string
  aggregateId: string
  entityId: string | null
  occurredAt: string
}
