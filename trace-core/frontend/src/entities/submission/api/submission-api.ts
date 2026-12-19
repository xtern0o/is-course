import { httpClient } from '../../../shared/api/http-client'
import type { UpdateContentModerationPayload } from '../../moderation/model/content-moderation'
import type { SliceResponse } from '../../../shared/api/slice'
import type { Submission, SubmissionAttachment } from '../model/submission'

const SUBMISSION_PAGE_SIZE = 10

export async function getSubmissionHistory(assignmentId: string, page: number) {
  const response = await httpClient.get<SliceResponse<Submission>>(
    `/api/submissions/assignment/${assignmentId}`,
    {
      params: {
        page,
        size: SUBMISSION_PAGE_SIZE,
      },
    },
  )

  return response.data
}

export async function getSubmission(id: string) {
  const response = await httpClient.get<Submission>(`/api/submissions/${id}`)
  return response.data
}

export async function updateSubmissionModeration(
  id: string,
  payload: UpdateContentModerationPayload,
) {
  const response = await httpClient.put<Submission>(
    `/api/submissions/${id}/moderation`,
    payload,
  )
  return response.data
}

export async function createSubmission(
  assignmentId: string,
  content: string,
  files: File[],
) {
  const formData = new FormData()
  formData.append(
    'request',
    new Blob(
      [
        JSON.stringify({
          content: content.trim() || null,
        }),
      ],
      { type: 'application/json' },
    ),
  )
  files.forEach((file) => formData.append('files', file))

  const response = await httpClient.post<Submission>(
    `/api/submissions/assignment/${assignmentId}`,
    formData,
  )

  return response.data
}

export async function downloadSubmissionAttachment(
  attachment: SubmissionAttachment,
) {
  const response = await httpClient.get<Blob>(
    `/api/submissions/attachments/${attachment.id}`,
    {
      responseType: 'blob',
    },
  )

  const url = URL.createObjectURL(response.data)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = attachment.originalName
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}
