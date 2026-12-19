package org.example.backendv2.dto.discussion_message.response

import org.example.backendv2.dto.moderation.response.ContentModerationResponse
import org.example.backendv2.dto.user.response.UserSummaryResponse
import java.time.Instant
import java.util.UUID

data class DiscussionMessageResponse(
    val id: UUID,
    val assignmentId: UUID,
    val author: UserSummaryResponse,
    val submissionId: UUID?,
    val reviewId: UUID?,
    val content: String?,
    val createdAt: Instant,
    val moderation: ContentModerationResponse,
)