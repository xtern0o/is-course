package org.example.backendv2.repository

import jakarta.persistence.LockModeType
import org.example.backendv2.entity.SubmissionAttempt
import org.example.backendv2.entity.enums.ContentModerationStatus
import org.example.backendv2.entity.enums.ProjectStatus
import org.example.backendv2.entity.enums.TeamMemberRole
import org.example.backendv2.repository.projection.PendingReviewSubmissionProjection
import org.springframework.data.domain.Pageable
import org.springframework.data.domain.Slice
import org.springframework.data.jpa.repository.EntityGraph
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Lock
import org.springframework.data.jpa.repository.Query
import org.springframework.data.repository.query.Param
import org.springframework.stereotype.Repository
import java.util.UUID

@Repository
interface SubmissionAttemptRepository : JpaRepository<SubmissionAttempt, UUID> {

    @EntityGraph(attributePaths = ["submittedBy"])
    fun findAllByAssignmentIdOrderBySubmittedAtDesc(
        assignmentId: UUID,
        pageable: Pageable,
    ): Slice<SubmissionAttempt>

    @EntityGraph(attributePaths = ["submittedBy"])
    fun findAllByAssignmentIdAndSubmittedBySsoSubjectOrderByAttemptNumberDesc(
        assignmentId: UUID,
        ssoSubject: String,
        pageable: Pageable,
    ): Slice<SubmissionAttempt>

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @EntityGraph(
        attributePaths = [
            "assignment",
            "assignment.team",
            "assignment.team.project",
            "assignment.team.project.manager",
        ],
    )
    fun findOneById(id: UUID): SubmissionAttempt?

    /**
     * Атомарно создать следующую попытку сдачи
     */
    @Query(
        value = """
        select submit_task(
            :assignmentId,
            :submittedBy,
            :content
        )
    """,
        nativeQuery = true,
    )
    fun submitTask(
        @Param("assignmentId")
        assignmentId: UUID,

        @Param("submittedBy")
        submittedBy: UUID,

        @Param("content")
        content: String?,
    ): UUID

    @Query(
        """
    select
        submission.id as id,
        assignment.id as assignmentId,
        project.id as projectId,
        project.name as projectName,
        team.id as teamId,
        team.name as teamName,
        task.id as taskId,
        task.title as taskTitle,
        author.id as authorId,
        author.username as authorUsername,
        author.displayName as authorDisplayName,
        author.role as authorRole,
        submission.attemptNumber as attemptNumber,
        submission.submittedAt as submittedAt,
        task.deadlineAt as deadlineAt,
        (
            select count(attachment.id)
            from SubmissionAttachment attachment
            where attachment.submission = submission
        ) as attachmentCount
    from SubmissionAttempt submission
    join submission.assignment assignment
    join assignment.team team
    join team.project project
    join assignment.task task
    join submission.submittedBy author
    where (
          project.manager.ssoSubject = :ssoSubject
          or exists (
              select member.id
              from TeamMember member
              where member.team = team
                and member.user.ssoSubject = :ssoSubject
                and member.membershipRole = :captainRole
          )
      )
      and not exists (
          select review.id
          from Review review
          where review.submission = submission
      )
      and author.ssoSubject <> :ssoSubject
      and project.status = :projectStatus
      and submission.moderation.status = :visibleModerationStatus
      and (
          :projectFilterDisabled = true
          or project.id = :projectId
      )
      and (
          :teamFilterDisabled = true
          or team.id = :teamId
      )
    """,
    )
    fun findPendingReview(
        @Param("ssoSubject")
        ssoSubject: String,

        @Param("captainRole")
        captainRole: TeamMemberRole,

        @Param("projectStatus")
        projectStatus: ProjectStatus,

        @Param("visibleModerationStatus")
        visibleModerationStatus: ContentModerationStatus,

        @Param("projectId")
        projectId: UUID?,

        @Param("projectFilterDisabled")
        projectFilterDisabled: Boolean,

        @Param("teamId")
        teamId: UUID?,

        @Param("teamFilterDisabled")
        teamFilterDisabled: Boolean,

        pageable: Pageable,
    ): Slice<PendingReviewSubmissionProjection>

    fun existsByAssignmentId(assignmentId: UUID): Boolean
}
