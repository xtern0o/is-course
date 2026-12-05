package org.example.backendv2.dto.discussion_message.request

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size

data class UpdateDiscussionMessageRequest(
    @field:NotBlank
    @field:Size(max = 10_000)
    val content: String,
)
