package org.example.backendv2.repository

import jakarta.persistence.LockModeType
import org.example.backendv2.entity.Assignment
import org.example.backendv2.entity.enums.AssignmentStatus
import org.example.backendv2.entity.enums.TaskExecutionMode
import org.example.backendv2.repository.projection.AssignmentSummaryProjection
import org.springframework.data.domain.Pageable
import org.springframework.data.domain.Slice
import org.springframework.data.jpa.repository.EntityGraph
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Lock
import org.springframework.data.jpa.repository.Query
import org.springframework.data.repository.query.Param
import java.time.Instant
import java.util.UUID

interface AssignmentRepository : JpaRepository<Assignment, UUID> {
    @EntityGraph(attributePaths = ["task"])
    fun findAllByTeamIdOrderByAssignedAtDesc(
        teamId: UUID,
        pageable: Pageable,
    ): Slice<Assignment>

    @EntityGraph(attributePaths = ["team"])
    fun findAllByTaskIdOrderByAssignedAtDesc(
        taskId: UUID,
        pageable: Pageable,
    ): Slice<Assignment>

    fun findByTeamIdAndTaskId(
        teamId: UUID,
        taskId: UUID,
    ): Assignment?

    fun existsByTaskId(taskId: UUID): Boolean

    fun existsByTeamId(teamId: UUID): Boolean

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    fun findOneById(id: UUID): Assignment?

    @Query(
        """
    select
        assignment.id as id,
        project.id as projectId,
        project.name as projectName,
        team.id as teamId,
        team.name as teamName,
        task.id as taskId,
        task.title as taskTitle,
        task.executionMode as executionMode,
        case
            when task.executionMode = :individualMode
                then coalesce(progress.status, :assignedStatus)
            else assignment.status
        end as status,
        task.deadlineAt as deadlineAt,
        assignment.assignedAt as assignedAt,
        case
            when task.executionMode = :individualMode then progress.completedAt
            else assignment.completedAt
        end as completedAt
    from Assignment assignment
    join assignment.team team
    join TeamMember member
      on member.team = team
     and member.user.ssoSubject = :ssoSubject
    join team.project project
    join assignment.task task
    left join AssignmentProgress progress
      on progress.assignment = assignment
     and progress.user = member.user
    where (
        (
            task.executionMode = :individualMode
            and coalesce(progress.status, :assignedStatus) in :statuses
        )
        or (
            task.executionMode <> :individualMode
            and assignment.status in :statuses
        )
      )
      and (
          :projectFilterDisabled = true
          or project.id = :projectId
      )
      and (
          :deadlineFilterDisabled = true
          or task.deadlineAt <= :deadlineBefore
      )
    """,
    )
    fun findCurrentUserAssignments(
        @Param("ssoSubject")
        ssoSubject: String,

        @Param("statuses")
        statuses: Set<AssignmentStatus>,

        @Param("individualMode")
        individualMode: TaskExecutionMode = TaskExecutionMode.INDIVIDUAL,

        @Param("assignedStatus")
        assignedStatus: AssignmentStatus = AssignmentStatus.ASSIGNED,

        @Param("projectId")
        projectId: UUID?,

        @Param("projectFilterDisabled")
        projectFilterDisabled: Boolean,

        @Param("deadlineBefore")
        deadlineBefore: Instant?,

        @Param("deadlineFilterDisabled")
        deadlineFilterDisabled: Boolean,

        pageable: Pageable,
    ): Slice<AssignmentSummaryProjection>
}
