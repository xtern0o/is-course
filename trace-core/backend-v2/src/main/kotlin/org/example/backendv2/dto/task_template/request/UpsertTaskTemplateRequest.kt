package org.example.backendv2.dto.task_template.request

import jakarta.validation.Valid
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size

data class UpsertTaskTemplateRequest(
    @field:NotBlank
    @field:Size(max = 255)
    val title: String,

    val description: String? = null,

    val expectedResult: String? = null,

    @field:Valid
    val parameters: List<UpsertTaskParameterRequest> = emptyList(),
)