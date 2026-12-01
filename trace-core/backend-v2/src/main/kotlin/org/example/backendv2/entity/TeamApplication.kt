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
import jakarta.validation.constraints.NotNull
import org.example.backendv2.dto.team_application.response.TeamApplicationResponse
import org.example.backendv2.entity.enums.ApplicationStatus
import org.hibernate.annotations.CreationTimestamp
import org.hibernate.annotations.UuidGenerator
import org.hibernate.id.uuid.UuidVersion7Strategy
import java.time.Instant
import java.util.UUID

@Entity
@Table(name = "team_application")
class TeamApplication(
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
    @field:JoinColumn(name = "applicant_id", nullable = false)
    var applicant: User,

    @field:Enumerated(EnumType.STRING)
    @field:Column(nullable = false, length = 30)
    var status: ApplicationStatus = ApplicationStatus.PENDING,

    @field:Column(columnDefinition = "text")
    var message: String? = null,

    @field:Column(name = "review_comment", columnDefinition = "text")
    var reviewComment: String? = null,

    @field:CreationTimestamp
    @field:Column(name = "created_at", nullable = false, updatable = false)
    var createdAt: Instant? = null,

    @field:Column(name = "reviewed_at")
    var reviewedAt: Instant? = null,

    @field:ManyToOne(fetch = FetchType.LAZY)
    @field:JoinColumn(name = "reviewed_by")
    var reviewedBy: User? = null,
)

fun TeamApplication.toResponse(): TeamApplicationResponse =
    TeamApplicationResponse(
        id = requireNotNull(id),
        team = team.toSummaryResponse(),
        applicant = applicant.toSummaryResponse(),
        status = status,
        message = message,
        reviewComment = reviewComment,
        createdAt = requireNotNull(createdAt),
        reviewedAt = reviewedAt,
        reviewedBy = reviewedBy?.toSummaryResponse(),
    )