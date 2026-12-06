package org.example.backendv2.dto.task.request

import jakarta.validation.constraints.Future
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size
import org.example.backendv2.entity.enums.TaskExecutionMode
import java.time.Instant

data class UpdateTaskRequest(
    @field:NotBlank
    @field:Size(max = 255)
    val title: String,

    @field:NotBlank
    val instructions: String,

    @field:Future
    val deadlineAt: Instant? = null,

    val executionMode: TaskExecutionMode = TaskExecutionMode.TEAM,
)
