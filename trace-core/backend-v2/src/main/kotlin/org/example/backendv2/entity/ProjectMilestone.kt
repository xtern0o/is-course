package org.example.backendv2.entity

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.FetchType
import jakarta.persistence.GeneratedValue
import jakarta.persistence.Id
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import jakarta.persistence.Table
import jakarta.persistence.UniqueConstraint
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.NotNull
import jakarta.validation.constraints.PositiveOrZero
import jakarta.validation.constraints.Size
import org.example.backendv2.dto.milestone.response.ProjectMilestoneResponse
import org.example.backendv2.dto.project_milestone.response.ProjectMilestoneResponse
import org.hibernate.annotations.CreationTimestamp
import org.hibernate.annotations.UuidGenerator
import org.hibernate.id.uuid.UuidVersion7Strategy
import java.time.Instant
import java.util.UUID


/**
 * Сущность для определения вех проекта, которые определяют
 * ключевое направление развития проекта и закрываются по ходу
 */
@Entity
@Table(
    name = "project_milestone",
    uniqueConstraints = [
        UniqueConstraint(
            name = "uq_project_milestone_position",
            columnNames = ["project_id", "position"],
        ),
    ],
)
class ProjectMilestone(
    @field:Id
    @field:GeneratedValue
    @field:UuidGenerator(algorithm = UuidVersion7Strategy::class)
    @field:Column(nullable = false, updatable = false)
    var id: UUID? = null,

    @field:NotNull
    @field:ManyToOne(fetch = FetchType.LAZY, optional = false)
    @field:JoinColumn(name = "project_id", nullable = false)
    var project: Project,

    @field:NotBlank
    @field:Size(max = 255)
    @field:Column(nullable = false, length = 255)
    var title: String,

    @field:Column(columnDefinition = "text")
    var description: String? = null,

    @field:PositiveOrZero
    @field:Column(nullable = false)
    var position: Int,

    @field:Column(nullable = false)
    var completed: Boolean = false,

    @field:Column(name = "completed_at")
    var completedAt: Instant? = null,

    @field:CreationTimestamp
    @field:Column(name = "created_at", nullable = false, updatable = false)
    var createdAt: Instant? = null,
)

fun ProjectMilestone.toResponse(): ProjectMilestoneResponse =
    ProjectMilestoneResponse(
        id = requireNotNull(id),
        projectId = requireNotNull(project.id),
        title = title,
        description = description,
        position = position,
        completed = completed,
        completedAt = completedAt,
        createdAt = requireNotNull(createdAt),
    )