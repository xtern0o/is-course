package org.example.backendv2.repository

import org.example.backendv2.entity.TaskTemplate
import org.springframework.data.domain.Pageable
import org.springframework.data.domain.Slice
import org.springframework.data.jpa.repository.EntityGraph
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.repository.query.Param
import org.springframework.stereotype.Repository
import java.util.UUID

@Repository
interface TaskTemplateRepository : JpaRepository<TaskTemplate, UUID> {
    @EntityGraph(attributePaths = ["createdBy"])
    fun findOneById(
        @Param("id") id: UUID,
    ): TaskTemplate?

    @EntityGraph(attributePaths = ["createdBy"])
    fun findByIdAndCreatedBySsoSubject(
        id: UUID,
        ssoSubject: String,
    ): TaskTemplate?

    @EntityGraph(attributePaths = ["createdBy"])
    fun findAllByOrderByCreatedAtDesc(
        pageable: Pageable,
    ): Slice<TaskTemplate>

    @EntityGraph(attributePaths = ["createdBy"])
    fun findAllByCreatedBySsoSubjectOrderByCreatedAtDesc(
        ssoSubject: String,
        pageable: Pageable,
    ): Slice<TaskTemplate>
}