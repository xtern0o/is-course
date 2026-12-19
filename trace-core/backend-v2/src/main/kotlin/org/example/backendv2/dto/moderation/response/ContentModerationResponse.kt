package org.example.backendv2.dto.moderation.response

import org.example.backendv2.dto.user.response.UserSummaryResponse
import org.example.backendv2.entity.enums.ContentModerationStatus
import java.time.Instant

data class ContentModerationResponse(
    val status: ContentModerationStatus,
    val reason: String?,
    val moderatedBy: UserSummaryResponse?,
    val moderatedAt: Instant?,
)
