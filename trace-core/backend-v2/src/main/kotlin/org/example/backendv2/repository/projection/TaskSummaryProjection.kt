package org.example.backendv2.repository.projection

import org.example.backendv2.dto.task.response.TaskSummaryResponse
import java.time.Instant
import java.util.UUID

interface TaskSummaryProjection {
    val id: UUID
    val projectId: UUID
    val templateId: UUID
    val title: String
    val deadlineAt: Instant?
    val createdAt: Instant
}

fun TaskSummaryProjection.toResponse(): TaskSummaryResponse =
    TaskSummaryResponse(
        id = id,
        projectId = projectId,
        templateId = templateId,
        title = title,
        deadlineAt = deadlineAt,
        createdAt = createdAt,
    )