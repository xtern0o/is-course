package org.example.backendv2.repository

import org.example.backendv2.entity.ProjectMilestone
import org.springframework.data.jpa.repository.EntityGraph
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Modifying
import org.springframework.data.jpa.repository.Query
import org.springframework.data.repository.query.Param
import org.springframework.stereotype.Repository
import java.util.UUID

@Repository
interface ProjectMilestoneRepository : JpaRepository<ProjectMilestone, UUID> {

    fun findAllByProjectIdOrderByPositionAsc(projectId: UUID, ): List<ProjectMilestone>

    @EntityGraph(attributePaths = ["project", "project.manager"])
    fun findOneById(id: UUID): ProjectMilestone?

    @Query(
        """
        select max(milestone.position)
        from ProjectMilestone milestone
        where milestone.project.id = :projectId
        """,
    )
    fun findMaxPositionByProjectId(
        @Param("projectId") projectId: UUID,
    ): Int?

    @Modifying(flushAutomatically = true)
    @Query(
        """
    delete from ProjectMilestone milestone
    where milestone.project.id = :projectId
    """,
    )
    fun deleteAllByProjectId(
        @Param("projectId") projectId: UUID,
    ): Int
}