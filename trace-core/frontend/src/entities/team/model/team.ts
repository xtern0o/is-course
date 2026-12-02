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
