package org.example.backendv2.repository

import org.example.backendv2.entity.AssignmentParameterValue
import org.springframework.data.jpa.repository.EntityGraph
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Modifying
import org.springframework.data.jpa.repository.Query
import org.springframework.data.repository.query.Param
import org.springframework.stereotype.Repository
import java.util.UUID

@Repository
interface AssignmentParameterValueRepository :
    JpaRepository<AssignmentParameterValue, UUID> {

    @EntityGraph(attributePaths = ["parameter"])
    fun findAllByAssignmentIdOrderByParameterNameAsc(
        assignmentId: UUID,
    ): List<AssignmentParameterValue>

    @EntityGraph(attributePaths = ["assignment", "parameter"])
    fun findAllByAssignmentIdInOrderByParameterNameAsc(
        assignmentIds: Collection<UUID>,
    ): List<AssignmentParameterValue>

    @Modifying(flushAutomatically = true)
    @Query(
        """
        delete from AssignmentParameterValue value
        where value.assignment.id = :assignmentId
        """,
    )
    fun deleteAllByAssignmentId(
        @Param("assignmentId") assignmentId: UUID,
    )
}