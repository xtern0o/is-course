package org.example.backendv2.dto.assignment.response

import org.example.backendv2.dto.task.response.TaskSummaryResponse
import org.example.backendv2.dto.team.response.TeamSummaryResponse
import org.example.backendv2.entity.enums.AssignmentStatus
import java.time.Instant
import java.util.UUID

data class AssignmentResponse(
    val id: UUID,
    val team: TeamSummaryResponse,
    val task: TaskSummaryResponse,
    val status: AssignmentStatus,
    val completion: AssignmentCompletionResponse?,
    val parameterValues: List<AssignmentParameterValueResponse>,
    val assignedAt: Instant,
    val completedAt: Instant?,
    val instructions: String?,
)
