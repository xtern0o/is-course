package org.example.backendv2.dto.assignment.response

import org.example.backendv2.entity.enums.AssignmentStatus
import org.example.backendv2.entity.enums.TaskExecutionMode
import java.time.Instant
import java.util.UUID

data class AssignmentSummaryResponse(
    val id: UUID,
    val projectId: UUID,
    val projectName: String,
    val teamId: UUID,
    val teamName: String,
    val taskId: UUID,
    val taskTitle: String,
    val executionMode: TaskExecutionMode,
    val status: AssignmentStatus,
    val deadlineAt: Instant?,
    val assignedAt: Instant,
    val completedAt: Instant?,
)
