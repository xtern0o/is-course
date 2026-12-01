package org.example.backendv2.dto.project_milestone.request

import jakarta.validation.Valid
import jakarta.validation.constraints.Size

data class ReplaceProjectMilestonesRequest(
    @field:Valid
    @field:Size(max = 100)
    val milestones: List<UpsertProjectMilestoneRequest>,
)