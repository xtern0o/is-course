package org.example.backendv2.dto.assignment.response

import org.example.backendv2.dto.task_template.response.TaskParameterResponse

data class AssignmentParameterValueResponse(
    val parameter: TaskParameterResponse,
    val value: String,
)