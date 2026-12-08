package org.example.backendv2.dto.team.response

import org.example.backendv2.entity.enums.TeamMemberRole
import org.example.backendv2.entity.enums.UserRole
import java.time.Instant
import java.util.UUID

data class TeamMemberResponse(
    val id: UUID,
    val username: String,
    val displayName: String,
    val role: UserRole,
    val membershipRole: TeamMemberRole,
    val joinedAt: Instant,
)
