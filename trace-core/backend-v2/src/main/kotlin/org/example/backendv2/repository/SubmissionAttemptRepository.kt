package org.example.backendv2.repository

import jakarta.persistence.LockModeType
import org.example.backendv2.entity.SubmissionAttempt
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
    fun findAllByAssignmentIdOrderByAttemptNumberDesc(
        assignmentId: UUID,
        pageable: Pageable,
    ): Slice<SubmissionAttempt>

    fun findFirstByAssignmentIdOrderByAttemptNumberDesc(
        assignmentId: UUID,
    ): SubmissionAttempt?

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
}