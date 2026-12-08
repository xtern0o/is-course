package org.example.backendv2.dto.task.response

import org.example.backendv2.entity.enums.TaskExecutionMode
import java.time.Instant
import java.util.UUID

data class TaskSummaryResponse(
    val id: UUID,
    val projectId: UUID,
    val templateId: UUID,
    val title: String,
    val deadlineAt: Instant?,
    val executionMode: TaskExecutionMode,
    val createdAt: Instant,
)
