package org.example.backendv2.dto.project_milestone.response

import java.time.Instant
import java.util.UUID

data class ProjectMilestoneResponse(
    val id: UUID,
    val projectId: UUID,
    val title: String,
    val description: String?,
    val position: Int,
    val completed: Boolean,
    val completedAt: Instant?,
    val createdAt: Instant,
)