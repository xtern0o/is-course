package org.example.backendv2.dto.announcement.response

import org.example.backendv2.dto.user.response.UserSummaryResponse
import java.time.Instant
import java.util.UUID

data class AnnouncementResponse(
    val id: UUID,
    val taskId: UUID,
    val author: UserSummaryResponse,
    val title: String,
    val content: String,
    val createdAt: Instant,
)