package org.example.backendv2.dto.submission.response

import org.example.backendv2.dto.moderation.response.ContentModerationResponse
import org.example.backendv2.dto.user.response.UserSummaryResponse
import java.time.Instant
import java.util.UUID

data class SubmissionResponse(
    val id: UUID,
    val assignmentId: UUID,
    val submittedBy: UserSummaryResponse,
    val attemptNumber: Int,
    val content: String?,
    val attachments: List<SubmissionAttachmentResponse>,
    val submittedAt: Instant,
    val late: Boolean,
    val moderation: ContentModerationResponse,
)
