package org.example.backendv2.repository.projection

import org.example.backendv2.dto.submission.response.PendingReviewSubmissionResponse
import org.example.backendv2.dto.user.response.UserSummaryResponse
import org.example.backendv2.entity.enums.UserRole
import java.time.Instant
import java.util.UUID

interface PendingReviewSubmissionProjection {
    val id: UUID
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
    val submittedAt: Instant
    val deadlineAt: Instant?
    val attachmentCount: Long
}

fun PendingReviewSubmissionProjection.toResponse() =
    PendingReviewSubmissionResponse(
        id = id,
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
        submittedAt = submittedAt,
        attachmentCount = attachmentCount,
        late = deadlineAt?.let(submittedAt::isAfter) ?: false,
    )
