package org.example.backendv2.dto.task_template.response

import org.example.backendv2.dto.user.response.UserSummaryResponse
import java.time.Instant
import java.util.UUID

data class TaskTemplateResponse(
    val id: UUID,
    val createdBy: UserSummaryResponse,
    val title: String,
    val description: String?,
    val expectedResult: String?,
    val parameters: List<TaskParameterResponse>,
    val createdAt: Instant,
)