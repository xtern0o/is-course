package org.example.backendv2.dto.submission.request

import jakarta.validation.constraints.Size

data class CreateSubmissionRequest(
    @field:Size(max = 10_000)
    val content: String? = null,
)