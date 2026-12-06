package org.example.backendv2.dto.submission.response

import org.example.backendv2.dto.user.response.UserSummaryResponse
import java.time.Instant
import java.util.UUID

data class PendingReviewSubmissionResponse(
    val id: UUID,
    val assignmentId: UUID,
    val projectId: UUID,
    val projectName: String,
    val teamId: UUID,
    val teamName: String,
    val taskId: UUID,
    val taskTitle: String,
    val submittedBy: UserSummaryResponse,
    val attemptNumber: Int,
    val submittedAt: Instant,
    val attachmentCount: Long,
    val late: Boolean,
)
