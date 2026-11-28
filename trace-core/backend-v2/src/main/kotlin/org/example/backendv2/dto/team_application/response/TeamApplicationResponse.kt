package org.example.backendv2.dto.team_application.response

import org.example.backendv2.dto.team.response.TeamSummaryResponse
import org.example.backendv2.dto.user.response.UserSummaryResponse
import org.example.backendv2.entity.enums.ApplicationStatus
import java.time.Instant
import java.util.UUID

data class TeamApplicationResponse(
    val id: UUID,
    val team: TeamSummaryResponse,
    val applicant: UserSummaryResponse,
    val status: ApplicationStatus,
    val message: String?,
    val reviewComment: String?,
    val createdAt: Instant,
    val reviewedAt: Instant?,
    val reviewedBy: UserSummaryResponse?,
)