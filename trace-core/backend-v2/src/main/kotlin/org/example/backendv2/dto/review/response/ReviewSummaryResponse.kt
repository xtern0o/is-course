package org.example.backendv2.dto.review.response

import org.example.backendv2.dto.user.response.UserSummaryResponse
import org.example.backendv2.entity.enums.ReviewDecision
import java.time.Instant
import java.util.UUID

data class ReviewSummaryResponse(
    val id: UUID,
    val submissionId: UUID,
    val assignmentId: UUID,
    val projectId: UUID,
    val projectName: String,
    val teamId: UUID,
    val teamName: String,
    val taskId: UUID,
    val taskTitle: String,
    val submittedBy: UserSummaryResponse,
    val attemptNumber: Int,
    val decision: ReviewDecision,
    val reviewedAt: Instant,
)
