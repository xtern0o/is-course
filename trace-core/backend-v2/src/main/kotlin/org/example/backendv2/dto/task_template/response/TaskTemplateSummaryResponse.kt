package org.example.backendv2.dto.task_template.response

import org.example.backendv2.dto.user.response.UserSummaryResponse
import java.time.Instant
import java.util.UUID

data class TaskTemplateSummaryResponse(
    val id: UUID,
    val createdBy: UserSummaryResponse,
    val title: String,
    val description: String?,
    val expectedResult: String?,
    val createdAt: Instant,
)