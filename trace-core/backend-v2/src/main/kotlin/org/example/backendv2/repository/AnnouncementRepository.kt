package org.example.backendv2.repository

import org.example.backendv2.entity.Announcement
import org.springframework.data.domain.Pageable
import org.springframework.data.domain.Slice
import org.springframework.data.jpa.repository.EntityGraph
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import org.springframework.data.repository.query.Param
import org.springframework.stereotype.Repository
import java.util.UUID

@Repository
interface AnnouncementRepository : JpaRepository<Announcement, UUID> {

    @EntityGraph(attributePaths = ["author"])
    fun findAllByTaskIdOrderByCreatedAtDesc(
        taskId: UUID,
        pageable: Pageable,
    ): Slice<Announcement>

    @EntityGraph(attributePaths = ["author"])
    @Query(
        """
        select announcement
        from Announcement announcement
        where exists (
            select assignment.id
            from Assignment assignment
            where assignment.task = announcement.task
              and assignment.team.id = :teamId
        )
        order by announcement.createdAt desc
        """,
    )
    fun findAllByTeamId(
        @Param("teamId") teamId: UUID,
        pageable: Pageable,
    ): Slice<Announcement>

    @EntityGraph(
        attributePaths = [
            "author",
            "task",
            "task.createdBy",
            "task.project",
            "task.project.manager",
        ],
    )
    fun findOneById(id: UUID): Announcement?
}