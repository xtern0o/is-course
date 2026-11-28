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
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.Size
import org.example.backendv2.dto.project.response.ProjectResponse
import org.example.backendv2.entity.enums.ProjectStatus
import org.example.backendv2.entity.enums.ProjectType
import org.hibernate.annotations.CreationTimestamp
import org.hibernate.annotations.UuidGenerator
import org.hibernate.id.uuid.UuidVersion7Strategy
import org.springframework.data.annotation.Version
import java.time.Instant
import java.util.UUID

@Entity
@Table(name = "project")
class Project(
    @field:Id
    @field:GeneratedValue
    @field:UuidGenerator(algorithm = UuidVersion7Strategy::class)
    @field:Column(nullable = false, updatable = false)
    var id: UUID? = null,

    @field:NotBlank
    @field:Size(max = 255)
    @field:Column(nullable = false, length = 255)
    var name: String,

    @field:Column(columnDefinition = "text")
    var description: String? = null,

    @field:Column(columnDefinition = "text")
    var goal: String? = null,

    @field:NotNull
    @field:Enumerated(EnumType.STRING)
    @field:Column(nullable = false, length = 30)
    var type: ProjectType,

    @field:Enumerated(EnumType.STRING)
    @field:Column(nullable = false, length = 30)
    var status: ProjectStatus = ProjectStatus.DRAFT,

    @field:NotNull
    @field:ManyToOne(fetch = FetchType.LAZY, optional = false)
    @field:JoinColumn(name = "manager_id", nullable = false)
    var manager: User,

    @field:CreationTimestamp
    @field:Column(name = "created_at", nullable = false, updatable = false)
    var createdAt: Instant? = null,

    @field:Column(name = "completed_at")
    var completedAt: Instant? = null,

    @field:Version
    @field:Column(nullable = false)
    var version: Long = 0,
)

fun Project.toResponse(): ProjectResponse =
    ProjectResponse(
        id = requireNotNull(id),
        name = name,
        description = description,
        goal = goal,
        type = type,
        status = status,
        manager = manager.toSummaryResponse(),
        createdAt = requireNotNull(createdAt),
        completedAt = completedAt,
    )