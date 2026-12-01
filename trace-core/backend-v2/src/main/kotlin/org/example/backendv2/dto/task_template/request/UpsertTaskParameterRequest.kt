package org.example.backendv2.dto.task_template.request

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size
import org.example.backendv2.entity.enums.ParameterType

data class UpsertTaskParameterRequest(
    @field:NotBlank
    @field:Size(max = 100)
    val name: String,

    val description: String? = null,

    val dataType: ParameterType,

    val defaultValue: String? = null,

    val required: Boolean = false,
)