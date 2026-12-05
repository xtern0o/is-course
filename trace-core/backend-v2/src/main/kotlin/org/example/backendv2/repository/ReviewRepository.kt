package org.example.backendv2.repository

import org.example.backendv2.entity.Review
import org.example.backendv2.entity.enums.ReviewDecision
import org.example.backendv2.repository.projection.ReviewSummaryProjection
import org.springframework.data.domain.Pageable
import org.springframework.data.domain.Slice
import org.springframework.data.jpa.repository.EntityGraph
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import org.springframework.data.repository.query.Param
import org.springframework.stereotype.Repository
import java.util.UUID

@Repository
interface ReviewRepository : JpaRepository<Review, UUID> {

    @EntityGraph(
        attributePaths = [
            "reviewer",
            "submission",
            "submission.assignment",
            "submission.assignment.team",
            "submission.assignment.team.project",
            "submission.assignment.team.project.manager",
        ],
    )
    fun findOneById(id: UUID): Review?

    @EntityGraph(
        attributePaths = [
            "reviewer",
            "submission",
            "submission.assignment",
            "submission.assignment.team",
            "submission.assignment.team.project",
            "submission.assignment.team.project.manager",
        ],
    )
    fun findBySubmissionId(submissionId: UUID): Review?

    @Query(
        """
        select
            review.id as id,
            submission.id as submissionId,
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
            review.decision as decision,
            review.reviewedAt as reviewedAt
        from Review review
        join review.submission submission
        join submission.assignment assignment
        join assignment.team team
        join team.project project
        join assignment.task task
        join submission.submittedBy author
        where review.reviewer.ssoSubject = :ssoSubject
          and (
              :projectFilterDisabled = true
              or project.id = :projectId
          )
          and (
              :teamFilterDisabled = true
              or team.id = :teamId
          )
          and (
              :decisionFilterDisabled = true
              or review.decision = :decision
          )
        order by review.reviewedAt desc
        """,
    )
    fun findReviewedByCurrentUser(
        @Param("ssoSubject") ssoSubject: String,
        @Param("projectId") projectId: UUID?,
        @Param("projectFilterDisabled") projectFilterDisabled: Boolean,
        @Param("teamId") teamId: UUID?,
        @Param("teamFilterDisabled") teamFilterDisabled: Boolean,
        @Param("decision") decision: ReviewDecision?,
        @Param("decisionFilterDisabled") decisionFilterDisabled: Boolean,
        pageable: Pageable,
    ): Slice<ReviewSummaryProjection>

    fun existsBySubmissionId(submissionId: UUID): Boolean
}
