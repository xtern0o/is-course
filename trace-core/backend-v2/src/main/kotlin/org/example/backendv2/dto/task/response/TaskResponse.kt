package org.example.backendv2.dto.task.response

import org.example.backendv2.dto.task_template.response.TaskTemplateSummaryResponse
import org.example.backendv2.dto.user.response.UserSummaryResponse
import java.time.Instant
import java.util.UUID

data class TaskResponse(
    val id: UUID,
    val projectId: UUID,
    val template: TaskTemplateSummaryResponse,
    val createdBy: UserSummaryResponse,
    val title: String,
    val instructions: String,
    val deadlineAt: Instant?,
    val createdAt: Instant,
)