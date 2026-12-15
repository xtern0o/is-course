package org.example.backendv2.repository

import org.example.backendv2.entity.DiscussionMessage
import org.springframework.data.domain.Pageable
import org.springframework.data.domain.Slice
import org.springframework.data.jpa.repository.EntityGraph
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import org.springframework.data.repository.query.Param
import org.springframework.stereotype.Repository
import java.util.UUID

@Repository
interface DiscussionMessageRepository :
    JpaRepository<DiscussionMessage, UUID> {

    @EntityGraph(attributePaths = ["author"])
    fun findAllByAssignmentIdOrderByCreatedAtDesc(
        assignmentId: UUID,
        pageable: Pageable,
    ): Slice<DiscussionMessage>

    @EntityGraph(attributePaths = ["author"])
    @Query(
        """
        select message
        from DiscussionMessage message
        left join message.submission submission
        left join submission.submittedBy submissionAuthor
        left join message.review review
        left join review.submission reviewedSubmission
        left join reviewedSubmission.submittedBy reviewedSubmissionAuthor
        where message.assignment.id = :assignmentId
          and (
              (message.submission is null and message.review is null)
              or submissionAuthor.ssoSubject = :ssoSubject
              or reviewedSubmissionAuthor.ssoSubject = :ssoSubject
          )
        order by message.createdAt desc
        """,
    )
    fun findVisibleIndividualMessages(
        @Param("assignmentId") assignmentId: UUID,
        @Param("ssoSubject") ssoSubject: String,
        pageable: Pageable,
    ): Slice<DiscussionMessage>

    @EntityGraph(
        attributePaths = [
            "author",
            "assignment",
            "assignment.team",
            "assignment.team.project",
            "assignment.team.project.manager",
        ],
    )
    fun findOneById(id: UUID): DiscussionMessage?
}
