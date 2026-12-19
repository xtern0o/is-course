package org.example.backendv2.dto.review.response

import org.example.backendv2.dto.moderation.response.ContentModerationResponse
import org.example.backendv2.dto.user.response.UserSummaryResponse
import org.example.backendv2.entity.enums.ReviewDecision
import java.time.Instant
import java.util.UUID

data class ReviewResponse(
    val id: UUID,
    val submissionId: UUID,
    val reviewer: UserSummaryResponse,
    val decision: ReviewDecision,
    val comment: String?,
    val reviewedAt: Instant,
    val moderation: ContentModerationResponse,
)