package org.example.backendv2.repository.projection

import org.example.backendv2.dto.review.response.ReviewSummaryResponse
import org.example.backendv2.dto.user.response.UserSummaryResponse
import org.example.backendv2.entity.enums.ReviewDecision
import org.example.backendv2.entity.enums.UserRole
import java.time.Instant
import java.util.UUID

interface ReviewSummaryProjection {
    val id: UUID
    val submissionId: UUID
    val assignmentId: UUID
    val projectId: UUID
    val projectName: String
    val teamId: UUID
    val teamName: String
    val taskId: UUID
    val taskTitle: String
    val authorId: UUID
    val authorUsername: String
    val authorDisplayName: String
    val authorRole: UserRole
    val attemptNumber: Int
    val decision: ReviewDecision
    val reviewedAt: Instant
}

fun ReviewSummaryProjection.toResponse(): ReviewSummaryResponse =
    ReviewSummaryResponse(
        id = id,
        submissionId = submissionId,
        assignmentId = assignmentId,
        projectId = projectId,
        projectName = projectName,
        teamId = teamId,
        teamName = teamName,
        taskId = taskId,
        taskTitle = taskTitle,
        submittedBy = UserSummaryResponse(
            id = authorId,
            username = authorUsername,
            displayName = authorDisplayName,
            role = authorRole,
        ),
        attemptNumber = attemptNumber,
        decision = decision,
        reviewedAt = reviewedAt,
    )
