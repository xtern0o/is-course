package org.example.backendv2.repository

import org.example.backendv2.entity.Project
import org.example.backendv2.entity.enums.ProjectStatus
import org.example.backendv2.entity.enums.ProjectType
import org.example.backendv2.repository.projection.ProjectSummaryProjection
import org.springframework.data.domain.Pageable
import org.springframework.data.domain.Slice
import org.springframework.data.jpa.repository.EntityGraph
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import org.springframework.data.repository.query.Param
import org.springframework.stereotype.Repository
import java.util.UUID

@Repository
interface ProjectRepository : JpaRepository<Project, UUID> {

    @EntityGraph(attributePaths = ["manager"])
    @Query(
        """
        select project
        from Project project
        where project.id = :id
        """,
    )
    fun findDetailedById(
        @Param("id") id: UUID,
    ): Project?

    fun existsByManagerId(id: UUID): Boolean

    /**
     * Найти проект и проверить, что у пользователя есть права на упраление им
     */
    @EntityGraph(attributePaths = ["manager"])
    fun findByIdAndManagerSsoSubject(
        id: UUID,
        ssoSubject: String,
    ): Project?

    @Query(
        """
        select
            project.id as id,
            project.name as name,
            project.description as description,
            project.type as type,
            project.status as status,
            project.createdAt as createdAt
        from Project project
        where project.status = :status
          and (:type is null or project.type = :type)
          and (
              :query = ''
              or lower(project.name) like concat('%', lower(:query), '%')
              or lower(coalesce(project.description, '')) like concat('%', lower(:query), '%')
          )
        """,
    )
    fun findAvailable(
        @Param("status") status: ProjectStatus,
        @Param("query") query: String,
        @Param("type") type: ProjectType?,
        pageable: Pageable,
    ): Slice<ProjectSummaryProjection>

    fun findAllProjectedByManagerSsoSubjectOrderByCreatedAtDesc(
        ssoSubject: String,
        pageable: Pageable,
    ): Slice<ProjectSummaryProjection>

    @Query(
        """
        select
            project.id as id,
            project.name as name,
            project.description as description,
            project.type as type,
            project.status as status,
            project.createdAt as createdAt
        from Project project
        where project.status <> :excludedStatus
          and exists (
              select member.id
              from TeamMember member
              where member.team.project = project
                and member.user.ssoSubject = :ssoSubject
          )
        order by project.createdAt desc
        """,
    )
    fun findParticipatingByUserSsoSubject(
        @Param("ssoSubject") ssoSubject: String,
        @Param("excludedStatus") excludedStatus: ProjectStatus,
        pageable: Pageable,
    ): Slice<ProjectSummaryProjection>
}
