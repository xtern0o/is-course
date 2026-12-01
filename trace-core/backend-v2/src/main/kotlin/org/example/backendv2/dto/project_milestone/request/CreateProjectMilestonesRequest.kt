package org.example.backendv2.dto.project_milestone.request

import jakarta.validation.Valid
import jakarta.validation.constraints.Size

data class CreateProjectMilestonesRequest(
    @field:Valid
    @field:Size(min = 1, max = 200)
    val milestones: List<UpsertProjectMilestoneRequest>,
)