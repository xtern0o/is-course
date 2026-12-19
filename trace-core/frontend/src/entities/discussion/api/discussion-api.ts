import { httpClient } from '../../../shared/api/http-client'
import type { UpdateContentModerationPayload } from '../../moderation/model/content-moderation'
import type { SliceResponse } from '../../../shared/api/slice'
import type {
  CreateDiscussionMessagePayload,
  DiscussionMessage,
  UpdateDiscussionMessagePayload,
} from '../model/discussion-message'

const DISCUSSION_PAGE_SIZE = 30

export async function getDiscussionMessages(
  assignmentId: string,
  page: number,
) {
  const response = await httpClient.get<SliceResponse<DiscussionMessage>>(
    `/api/discussion-messages/assignment/${assignmentId}`,
    {
      params: {
        page,
        size: DISCUSSION_PAGE_SIZE,
      },
    },
  )

  return response.data
}

export async function createDiscussionMessage(
  assignmentId: string,
  payload: CreateDiscussionMessagePayload,
) {
  const response = await httpClient.post<DiscussionMessage>(
    `/api/discussion-messages/assignment/${assignmentId}`,
    payload,
  )

  return response.data
}

export async function updateDiscussionModeration(
  messageId: string,
  payload: UpdateContentModerationPayload,
) {
  const response = await httpClient.put<DiscussionMessage>(
    `/api/discussion-messages/${messageId}/moderation`,
    payload,
  )
  return response.data
}

export async function updateDiscussionMessage(
  messageId: string,
  payload: UpdateDiscussionMessagePayload,
) {
  const response = await httpClient.patch<DiscussionMessage>(
    `/api/discussion-messages/${messageId}`,
    payload,
  )

  return response.data
}
