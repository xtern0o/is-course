package org.example.backendv2.repository

import org.example.backendv2.entity.AssignmentProgress
import org.example.backendv2.entity.enums.AssignmentStatus
import org.example.backendv2.repository.projection.AssignmentCompletionProjection
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import org.springframework.data.repository.query.Param
import java.util.UUID

/**
 * Для получения личного статуса и агрегата команды для капитана/владельца проекта
 */
interface AssignmentProgressRepository : JpaRepository<AssignmentProgress, UUID> {
    fun findAllByAssignmentIdInAndUserSsoSubject(
        assignmentIds: Collection<UUID>,
        ssoSubject: String,
    ): List<AssignmentProgress>

    @Query(
        """
        select
            assignment.id as assignmentId,
            count(member.id) as totalMembers,
            coalesce(sum(case when progress.status = :submitted then 1 else 0 end), 0) as submittedMembers,
            coalesce(sum(case when progress.status = :revisionRequired then 1 else 0 end), 0) as revisionRequiredMembers,
            coalesce(sum(case when progress.status = :completed then 1 else 0 end), 0) as completedMembers,
            max(progress.completedAt) as lastCompletedAt
        from Assignment assignment
        join assignment.team team
        join TeamMember member on member.team = team
        left join AssignmentProgress progress
            on progress.assignment = assignment
           and progress.user = member.user
        where assignment.id in :assignmentIds
        group by assignment.id
        """,
    )
    fun findCompletionByAssignmentIdIn(
        @Param("assignmentIds") assignmentIds: Collection<UUID>,
        @Param("submitted") submitted: AssignmentStatus = AssignmentStatus.SUBMITTED,
        @Param("revisionRequired") revisionRequired: AssignmentStatus = AssignmentStatus.REVISION_REQUIRED,
        @Param("completed") completed: AssignmentStatus = AssignmentStatus.COMPLETED,
    ): List<AssignmentCompletionProjection>
}
