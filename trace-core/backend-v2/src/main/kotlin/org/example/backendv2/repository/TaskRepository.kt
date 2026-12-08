package org.example.backendv2.repository

import org.example.backendv2.entity.Task
import org.example.backendv2.repository.projection.TaskSummaryProjection
import org.springframework.data.domain.Pageable
import org.springframework.data.domain.Slice
import org.springframework.data.jpa.repository.EntityGraph
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import org.springframework.data.repository.query.Param
import org.springframework.stereotype.Repository
import java.util.UUID

@Repository
interface TaskRepository : JpaRepository<Task, UUID> {

    @EntityGraph(
        attributePaths = [
            "project",
            "project.manager",
            "template",
            "template.createdBy",
            "createdBy",
        ],
    )
    fun findOneById(id: UUID): Task?

    @EntityGraph(
        attributePaths = [
            "project",
            "project.manager",
            "template",
            "template.createdBy",
            "createdBy",
        ],
    )
    fun findByIdAndProjectManagerSsoSubject(
        id: UUID,
        ssoSubject: String,
    ): Task?

    @Query(
        """
        select
            task.id as id,
            task.project.id as projectId,
            task.template.id as templateId,
            task.title as title,
            task.deadlineAt as deadlineAt,
            task.executionMode as executionMode,
            task.createdAt as createdAt
        from Task task
        where task.project.id = :projectId
        order by task.createdAt desc
        """,
    )
    fun findAllSummariesByProjectId(
        @Param("projectId") projectId: UUID,
        pageable: Pageable,
    ): Slice<TaskSummaryProjection>

    fun existsByTemplateId(templateId: UUID): Boolean
}
