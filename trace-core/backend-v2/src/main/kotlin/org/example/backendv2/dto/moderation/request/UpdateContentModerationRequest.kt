package org.example.backendv2.dto.moderation.request

import jakarta.validation.constraints.Size

data class UpdateContentModerationRequest(
    val blocked: Boolean,

    @field:Size(max = 1000)
    val reason: String? = null,
)
