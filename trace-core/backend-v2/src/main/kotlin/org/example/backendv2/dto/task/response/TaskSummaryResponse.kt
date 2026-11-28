package org.example.backendv2.dto.task.response

import java.time.Instant
import java.util.UUID

data class TaskSummaryResponse(
    val id: UUID,
    val projectId: UUID,
    val templateId: UUID,
    val title: String,
    val deadlineAt: Instant?,
    val createdAt: Instant,
)