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
import org.example.backendv2.entity.enums.AssignmentStatus
import org.hibernate.annotations.UuidGenerator
import org.hibernate.id.uuid.UuidVersion7Strategy
import java.time.Instant
import java.util.UUID

@Entity
@Table(
    name = "assignment_progress",
    uniqueConstraints = [
        UniqueConstraint(
            name = "uq_assignment_progress_assignment_user",
            columnNames = ["team_task_id", "user_id"],
        ),
    ],
)
class AssignmentProgress(
    @field:Id
    @field:GeneratedValue
    @field:UuidGenerator(algorithm = UuidVersion7Strategy::class)
    @field:Column(nullable = false, updatable = false)
    var id: UUID? = null,

    @field:NotNull
    @field:ManyToOne(fetch = FetchType.LAZY, optional = false)
    @field:JoinColumn(name = "team_task_id", nullable = false)
    var assignment: Assignment,

    @field:NotNull
    @field:ManyToOne(fetch = FetchType.LAZY, optional = false)
    @field:JoinColumn(name = "user_id", nullable = false)
    var user: User,

    @field:Enumerated(EnumType.STRING)
    @field:Column(nullable = false, length = 30)
    var status: AssignmentStatus = AssignmentStatus.ASSIGNED,

    @field:Column(name = "completed_at")
    var completedAt: Instant? = null,
)
