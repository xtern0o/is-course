package org.example.backendv2.dto.discussion_message.request

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size
import java.util.UUID

data class CreateDiscussionMessageRequest(
    @field:NotBlank
    @field:Size(max = 10_000)
    val content: String,

    val submissionId: UUID? = null,

    val reviewId: UUID? = null,
)