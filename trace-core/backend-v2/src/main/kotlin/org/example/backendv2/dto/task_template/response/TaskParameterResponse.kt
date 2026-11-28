package org.example.backendv2.dto.task_template.response

import org.example.backendv2.entity.enums.ParameterType
import java.util.UUID

data class TaskParameterResponse(
    val id: UUID,
    val name: String,
    val description: String?,
    val dataType: ParameterType,
    val defaultValue: String?,
    val required: Boolean,
)
