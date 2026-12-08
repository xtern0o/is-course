package org.example.backendv2.entity

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.FetchType
import jakarta.persistence.GeneratedValue
import jakarta.persistence.Id
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import jakarta.persistence.Table
import jakarta.persistence.UniqueConstraint
import jakarta.validation.constraints.NotNull
import org.example.backendv2.dto.team.response.TeamMemberResponse
import org.example.backendv2.entity.enums.TeamMemberRole
import org.hibernate.annotations.CreationTimestamp
import org.hibernate.annotations.UuidGenerator
import org.hibernate.id.uuid.UuidVersion7Strategy
import java.time.Instant
import java.util.UUID

@Entity
@Table(
    name = "team_member",
    uniqueConstraints = [
        UniqueConstraint(
            name = "uq_team_member_team_user",
            columnNames = ["team_id", "user_id"],
        ),
    ],
)
class TeamMember(
    @field:Id
    @field:GeneratedValue
    @field:UuidGenerator(algorithm = UuidVersion7Strategy::class)
    @field:Column(nullable = false, updatable = false)
    var id: UUID? = null,

    @field:NotNull
    @field:ManyToOne(fetch = FetchType.LAZY, optional = false)
    @field:JoinColumn(name = "team_id", nullable = false)
    var team: Team,

    @field:NotNull
    @field:ManyToOne(fetch = FetchType.LAZY, optional = false)
    @field:JoinColumn(name = "user_id", nullable = false)
    var user: User,

    @field:Enumerated(EnumType.STRING)
    @field:Column(name = "membership_role", nullable = false, length = 30)
    var membershipRole: TeamMemberRole = TeamMemberRole.MEMBER,

    @field:CreationTimestamp
    @field:Column(name = "joined_at", nullable = false, updatable = false)
    var joinedAt: Instant? = null,
)

fun TeamMember.toResponse(): TeamMemberResponse =
    TeamMemberResponse(
        id = requireNotNull(user.id),
        username = user.username,
        displayName = user.displayName,
        role = user.role,
        membershipRole = membershipRole,
        joinedAt = requireNotNull(joinedAt),
    )
