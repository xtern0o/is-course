package org.example.backendv2.repository

import org.example.backendv2.entity.Review
import org.springframework.data.jpa.repository.EntityGraph
import org.springframework.data.jpa.repository.JpaRepository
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

    fun existsBySubmissionId(submissionId: UUID): Boolean
}