package org.example.backendv2.repository

import jakarta.persistence.LockModeType
import org.example.backendv2.entity.Assignment
import org.example.backendv2.entity.enums.AssignmentStatus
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
        assignment.status as status,
        task.deadlineAt as deadlineAt,
        assignment.assignedAt as assignedAt,
        assignment.completedAt as completedAt
    from Assignment assignment
    join assignment.team team
    join team.project project
    join assignment.task task
    where exists (
        select member.id
        from TeamMember member
        where member.team = team
          and member.user.ssoSubject = :ssoSubject
    )
      and assignment.status in :statuses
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
