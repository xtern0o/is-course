package org.example.backendv2.dto.team.request

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size

data class KickTeamMemberRequest(
    @field:NotBlank
    @field:Size(max = 1000)
    val reason: String,
)
