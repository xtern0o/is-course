package org.example.backendv2.repository

import org.example.backendv2.entity.TaskParameter
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Modifying
import org.springframework.data.jpa.repository.Query
import org.springframework.data.repository.query.Param
import org.springframework.stereotype.Repository
import java.util.UUID

@Repository
interface TaskParameterRepository : JpaRepository<TaskParameter, UUID> {
    fun findAllByTemplateIdOrderByNameAsc(
        templateId: UUID,
    ): List<TaskParameter>

    @Modifying(flushAutomatically = true)
    @Query(
        """
    delete from TaskParameter parameter
    where parameter.template.id = :templateId
    """,
    )
    fun deleteAllByTemplateId(
        @Param("templateId") templateId: UUID,
    )
}