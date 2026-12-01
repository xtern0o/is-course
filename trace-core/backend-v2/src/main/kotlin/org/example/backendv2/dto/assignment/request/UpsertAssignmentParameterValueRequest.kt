package org.example.backendv2.dto.assignment.request

import jakarta.validation.constraints.NotBlank
import java.util.UUID

data class UpsertAssignmentParameterValueRequest(
    val parameterId: UUID,

    @field:NotBlank
    val value: String,
)