import type { UserSummary } from '../../user/model/user'

export interface Announcement {
  id: string
  taskId: string
  author: UserSummary
  title: string
  content: string
  createdAt: string
}

export interface CreateAnnouncementPayload {
  title: string
  content: string
}
