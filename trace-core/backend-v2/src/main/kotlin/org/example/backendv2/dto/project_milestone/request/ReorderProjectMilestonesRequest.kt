package org.example.backendv2.dto.project_milestone.request

import jakarta.validation.constraints.NotEmpty
import java.util.UUID

data class ReorderProjectMilestonesRequest(
    @field:NotEmpty
    val milestoneIds: List<UUID>,
)