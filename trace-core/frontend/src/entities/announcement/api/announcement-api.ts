import { httpClient } from '../../../shared/api/http-client'
import type { SliceResponse } from '../../../shared/api/slice'
import type {
  Announcement,
  CreateAnnouncementPayload,
} from '../model/announcement'

const ANNOUNCEMENT_PAGE_SIZE = 20

export async function getTeamAnnouncements(teamId: string, page: number) {
  const response = await httpClient.get<SliceResponse<Announcement>>(
    `/api/announcements/team/${teamId}`,
    {
      params: {
        page,
        size: ANNOUNCEMENT_PAGE_SIZE,
      },
    },
  )
  return response.data
}

export async function createAnnouncement(
  taskId: string,
  payload: CreateAnnouncementPayload,
) {
  const response = await httpClient.post<Announcement>(
    `/api/announcements/task/${taskId}`,
    payload,
  )
  return response.data
}
