package org.example.backendv2.dto.assignment.request

import jakarta.validation.Valid

data class UpsertAssignmentRequest(
    @field:Valid
    val parameterValues: List<UpsertAssignmentParameterValueRequest> = emptyList(),
)