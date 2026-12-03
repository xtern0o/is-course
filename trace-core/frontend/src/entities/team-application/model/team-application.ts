import type { TeamSummary } from '../../team/model/team'
import type { UserSummary } from '../../user/model/user'

export type TeamApplicationStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED'

export interface TeamApplication {
  id: string
  team: TeamSummary
  applicant: UserSummary
  status: TeamApplicationStatus
  message: string | null
  reviewComment: string | null
  createdAt: string
  reviewedAt: string | null
  reviewedBy: UserSummary | null
}

const statusLabels: Record<TeamApplicationStatus, string> = {
  PENDING: 'Ожидает решения',
  ACCEPTED: 'Принята',
  REJECTED: 'Отклонена',
}

export function getTeamApplicationStatusLabel(status: TeamApplicationStatus) {
  return statusLabels[status]
}
