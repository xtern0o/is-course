package org.example.backendv2.dto.project_milestone.request

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size

data class UpsertProjectMilestoneRequest(
    @field:NotBlank
    @field:Size(max = 255)
    val title: String,

    @field:Size(max = 10_000)
    val description: String? = null,
)