package org.example.backendv2.repository

import jakarta.persistence.LockModeType
import org.example.backendv2.entity.TeamMember
import org.example.backendv2.entity.enums.TeamMemberRole
import org.example.backendv2.repository.projection.TeamSummaryProjection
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
interface TeamMemberRepository : JpaRepository<TeamMember, UUID> {
    @Query(
        """
        select member.user.id
        from TeamMember member
        where member.team.id = :teamId
        """,
    )
    fun findUserIdsByTeamId(
        @Param("teamId") teamId: UUID,
    ): List<UUID>

    @Query(
        """
        select member.user.id
        from TeamMember member
        where member.team.id = :teamId
          and member.membershipRole = :membershipRole
        """,
    )
    fun findUserIdsByTeamIdAndMembershipRole(
        @Param("teamId") teamId: UUID,
        @Param("membershipRole") membershipRole: TeamMemberRole,
    ): List<UUID>

    @EntityGraph(attributePaths = ["user"])
    fun findAllByTeamIdOrderByJoinedAtAsc(
        teamId: UUID,
    ): List<TeamMember>

    @EntityGraph(attributePaths = ["team", "team.project"])
    fun findAllByUserIdOrderByJoinedAtDesc(
        userId: UUID,
        pageable: Pageable,
    ): Slice<TeamMember>

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    fun findByTeamIdAndUserId(
        teamId: UUID,
        userId: UUID,
    ): TeamMember?

    fun existsByTeamIdAndUserId(teamId: UUID, userId: UUID): Boolean

    @Query(
        """
    select
        team.id as id,
        team.project.id as projectId,
        team.name as name,
        team.description as description,
        team.recruitmentOpen as recruitmentOpen
    from TeamMember member
    join member.team team
    where member.user.ssoSubject = :ssoSubject
    order by member.joinedAt desc
    """,
    )
    fun findTeamSummariesByUserSsoSubject(
        @Param("ssoSubject") ssoSubject: String,
        pageable: Pageable,
    ): Slice<TeamSummaryProjection>

    fun existsByTeamIdAndUserSsoSubject(
        teamId: UUID,
        ssoSubject: String,
    ): Boolean

    fun existsByTeamIdAndUserSsoSubjectAndMembershipRole(
        teamId: UUID,
        ssoSubject: String,
        membershipRole: TeamMemberRole,
    ): Boolean

    @Query(
        """
        select case when count(member) > 0 then true else false end
        from TeamMember member
        where member.user.ssoSubject = :ssoSubject
          and member.membershipRole = :membershipRole
          and member.team.id in (
              select assignment.team.id
              from Assignment assignment
              where assignment.task.id = :taskId
          )
        """,
    )
    fun existsByTaskIdAndUserSsoSubjectAndMembershipRole(
        @Param("taskId") taskId: UUID,
        @Param("ssoSubject") ssoSubject: String,
        @Param("membershipRole") membershipRole: TeamMemberRole,
    ): Boolean

    /**
     * состоит ли пользователь хотя бы в одной команде, которой назначено задание
     */
    @Query(
        """
    select case when count(member) > 0 then true else false end
    from TeamMember member
    where member.user.ssoSubject = :ssoSubject
      and member.team.id in (
          select assignment.team.id
          from Assignment assignment
          where assignment.task.id = :taskId
      )
    """,
    )
    fun existsByTaskIdAndUserSsoSubject(
        @Param("taskId") taskId: UUID,
        @Param("ssoSubject") ssoSubject: String,
    ): Boolean
}
