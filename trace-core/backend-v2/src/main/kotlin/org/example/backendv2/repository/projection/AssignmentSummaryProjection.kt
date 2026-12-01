package org.example.backendv2.repository.projection

import org.example.backendv2.dto.assignment.response.AssignmentSummaryResponse
import org.example.backendv2.entity.enums.AssignmentStatus
import java.time.Instant
import java.util.UUID

interface AssignmentSummaryProjection {
    val id: UUID
    val projectId: UUID
    val projectName: String
    val teamId: UUID
    val teamName: String
    val taskId: UUID
    val taskTitle: String
    val status: AssignmentStatus
    val deadlineAt: Instant?
    val assignedAt: Instant
    val completedAt: Instant?
}

fun AssignmentSummaryProjection.toResponse(): AssignmentSummaryResponse =
    AssignmentSummaryResponse(
        id = id,
        projectId = projectId,
        projectName = projectName,
        teamId = teamId,
        teamName = teamName,
        taskId = taskId,
        taskTitle = taskTitle,
        status = status,
        deadlineAt = deadlineAt,
        assignedAt = assignedAt,
        completedAt = completedAt,
    )