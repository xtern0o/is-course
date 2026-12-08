import type { UserSummary } from '../../user/model/user'

export type TeamMemberRole = 'MEMBER' | 'CAPTAIN'

export interface TeamMember extends UserSummary {
  membershipRole: TeamMemberRole
  joinedAt: string
}

export interface TeamSummary {
  id: string
  projectId: string
  name: string
  description: string | null
  recruitmentOpen: boolean
}

export interface Team extends TeamSummary {
  createdAt: string
}
