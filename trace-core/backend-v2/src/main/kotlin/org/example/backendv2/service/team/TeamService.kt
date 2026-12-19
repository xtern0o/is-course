package org.example.backendv2.service.team

import org.example.backendv2.dto.team.request.KickTeamMemberRequest
import org.example.backendv2.dto.team.request.UpsertTeamRequest
import org.example.backendv2.dto.team.response.TeamMemberResponse
import org.example.backendv2.dto.team.response.TeamResponse
import org.example.backendv2.dto.team.response.TeamSummaryResponse
import org.example.backendv2.dto.user.response.UserSummaryResponse
import org.example.backendv2.entity.Team
import org.example.backendv2.entity.TeamMember
import org.example.backendv2.entity.TeamMembershipEvent
import org.example.backendv2.entity.User
import org.example.backendv2.entity.enums.ProjectStatus
import org.example.backendv2.entity.enums.TeamMemberRole
import org.example.backendv2.entity.enums.TeamMembershipEventType
import org.example.backendv2.entity.toResponse
import org.example.backendv2.entity.toSummaryResponse
import org.example.backendv2.repository.AssignmentRepository
import org.example.backendv2.repository.TeamMemberRepository
import org.example.backendv2.repository.TeamMembershipEventRepository
import org.example.backendv2.repository.TeamRepository
import org.example.backendv2.repository.projection.toResponse
import org.example.backendv2.service.access.AccessPolicy
import org.example.backendv2.service.jwt.JwtService
import org.example.backendv2.service.project.ProjectService
import org.example.backendv2.service.realtime.RealtimeEventPublisher
import org.example.backendv2.service.realtime.RealtimeEventType
import org.example.backendv2.service.realtime.RealtimeScope
import org.example.backendv2.service.user.UserService
import org.springframework.data.domain.Pageable
import org.springframework.data.domain.Slice
import org.springframework.security.access.AccessDeniedException
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

@Service
class TeamService(
    private val teamRepository: TeamRepository,
    private val assignmentRepository: AssignmentRepository,
    private val teamMemberRepository: TeamMemberRepository,
    private val teamMembershipEventRepository: TeamMembershipEventRepository,
    private val projectService: ProjectService,
    private val userService: UserService,
    private val jwtService: JwtService,
    private val accessPolicy: AccessPolicy,
    private val realtimeEventPublisher: RealtimeEventPublisher,
) {
    @Transactional
    fun create(
        projectId: UUID,
        jwt: Jwt,
        request: UpsertTeamRequest,
    ): TeamResponse {
        val project = projectService.requireManagedProject(
            id = projectId,
            jwt = jwt,
        )

        projectService.checkEditable(project)

        val team = Team(
            project = project,
            name = request.name.trim(),
            description = request.description?.trim(),
        )

        return teamRepository.saveAndFlush(team).toResponse()
    }

    @Transactional(readOnly = true)
    fun getById(
        id: UUID,
        jwt: Jwt,
    ): TeamResponse =
        requireVisibleTeam(id, jwt).toResponse()

    @Transactional(readOnly = true)
    fun getByProjectId(
        projectId: UUID,
        jwt: Jwt,
        pageable: Pageable,
    ): Slice<TeamSummaryResponse> {
        projectService.getById(projectId, jwt)

        return teamRepository.findSummariesByProjectId(projectId, pageable)
            .map { it.toResponse() }
    }

    @Transactional(readOnly = true)
    fun getCurrentUserTeams(
        jwt: Jwt,
        pageable: Pageable,
    ): Slice<TeamSummaryResponse> =
        teamMemberRepository
            .findTeamSummariesByUserSsoSubject(
                ssoSubject = jwtService.getSubject(jwt),
                pageable = pageable,
            )
            .map { it.toResponse() }

    @Transactional(readOnly = true)
    fun getManagedTeams(
        jwt: Jwt,
        pageable: Pageable,
    ): Slice<TeamSummaryResponse> =
        teamRepository
            .findManagedSummariesByUserSsoSubject(
                ssoSubject = jwtService.getSubject(jwt),
                pageable = pageable,
            )
            .map { it.toResponse() }

    @Transactional(readOnly = true)
    fun getMembers(
        teamId: UUID,
        jwt: Jwt,
    ): List<TeamMemberResponse> {
        requireVisibleTeam(teamId, jwt)

        return teamMemberRepository
            .findAllByTeamIdOrderByJoinedAtAsc(teamId)
            .map(TeamMember::toResponse)
    }

    @Transactional
    fun update(
        id: UUID,
        jwt: Jwt,
        request: UpsertTeamRequest,
    ): TeamResponse {
        val team = requireManagedTeam(
            id = id,
            jwt = jwt,
        )

        projectService.checkEditable(team.project)

        return team.apply {
            name = request.name.trim()
            description = request.description?.trim()
        }.toResponse()
    }

    /**
     * Удалить команду без назначенных заданий
     */
    @Transactional
    fun delete(
        id: UUID,
        jwt: Jwt,
    ) {
        val team = teamRepository.findOneForUpdateById(id)
            ?: throw NoSuchElementException(
                "команда с id=$id не найдена",
            )

        accessPolicy.checkCanActFor(
            ownerSsoSubject = team.project.manager.ssoSubject,
            jwt = jwt,
            message = "удалить команду может только управляющий проектом или администратор",
        )

        projectService.checkEditable(team.project)

        check(!assignmentRepository.existsByTeamId(id)) {
            "нельзя удалить команду, которой назначены задания"
        }

        teamRepository.delete(team)
        teamRepository.flush()
    }

    @Transactional
    fun setRecruitmentOpen(
        id: UUID,
        jwt: Jwt,
        open: Boolean,
    ): TeamResponse {
        val team = requireManagedTeam(
            id = id,
            jwt = jwt,
        )

        projectService.checkEditable(team.project)

        team.recruitmentOpen = open
        return team.toResponse()
    }

    /**
     * Добавить участника в команду
     */
    @Transactional
    fun addMember(
        teamId: UUID,
        userId: UUID,
        jwt: Jwt,
    ): UserSummaryResponse {
        val team = requireManagedTeam(
            id = teamId,
            jwt = jwt,
        )

        projectService.checkEditable(team.project)

        val user = userService.requireById(userId)
        addMemberToTeam(team, user)
        publishMembersChanged(team, userId)

        return user.toSummaryResponse()
    }

    /**
     * Изменить роль участника команды
     */
    @Transactional
    fun setMemberRole(
        teamId: UUID,
        userId: UUID,
        membershipRole: TeamMemberRole,
        jwt: Jwt,
    ): TeamMemberResponse {
        val team = requireManagedTeam(
            id = teamId,
            jwt = jwt,
        )

        projectService.checkEditable(team.project)

        val membership = teamMemberRepository.findByTeamIdAndUserId(
            teamId = teamId,
            userId = userId,
        ) ?: throw NoSuchElementException(
            "пользователь не состоит в указанной команде",
        )

        membership.membershipRole = membershipRole
        publishMembersChanged(team, userId)
        return membership.toResponse()
    }

    /**
     * Исключить участника из команды
     */
    @Transactional
    fun kickMember(
        teamId: UUID,
        userId: UUID,
        request: KickTeamMemberRequest,
        jwt: Jwt,
    ) {
        val team = requireById(teamId)
        val actor = userService.requireCurrentUser(jwt)
        val membership = requireMembership(teamId, userId)

        projectService.checkEditable(team.project)

        check(actor.id != userId) {
            "для выхода из команды используйте отдельную операцию"
        }

        checkCanKickMember(
            team = team,
            targetMembership = membership,
            actor = actor,
            jwt = jwt,
        )

        teamMembershipEventRepository.save(
            TeamMembershipEvent(
                team = team,
                user = membership.user,
                performedBy = actor,
                eventType = TeamMembershipEventType.KICKED,
                reason = request.reason.trim(),
            ),
        )
        teamMemberRepository.delete(membership)
        publishMembersChanged(team, userId)
    }

    /**
     * Выйти из команды
     */
    @Transactional
    fun leaveTeam(
        teamId: UUID,
        jwt: Jwt,
    ) {
        val team = requireById(teamId)
        val user = userService.requireCurrentUser(jwt)
        val userId = requireNotNull(user.id)
        val membership = requireMembership(teamId, userId)

        projectService.checkEditable(team.project)

        teamMembershipEventRepository.save(
            TeamMembershipEvent(
                team = team,
                user = user,
                performedBy = user,
                eventType = TeamMembershipEventType.LEFT,
            ),
        )
        teamMemberRepository.delete(membership)
        publishMembersChanged(team, userId)
    }

    /**
     * Один метод для перемещения участнкиа из одной команды в другую
     */
    @Transactional
    fun moveMember(
        sourceTeamId: UUID,
        targetTeamId: UUID,
        userId: UUID,
        jwt: Jwt,
    ): UserSummaryResponse {
        require(sourceTeamId != targetTeamId) {
            "исходная и целевая команды должны различаться"
        }

        val sourceTeam = requireManagedTeam(
            id = sourceTeamId,
            jwt = jwt,
        )

        val targetTeam = requireManagedTeam(
            id = targetTeamId,
            jwt = jwt,
        )

        check(sourceTeam.project.id == targetTeam.project.id) {
            "перемещать пользователя можно только между командами одного проекта"
        }

        projectService.checkEditable(sourceTeam.project)

        val user = userService.requireById(userId)

        checkMemberCanBeAdded(targetTeam, user)
        removeMemberFromTeam(sourceTeamId, userId)

        teamMemberRepository.save(
            TeamMember(
                team = targetTeam,
                user = user,
            ),
        )

        publishMembersChanged(sourceTeam, userId)
        publishMembersChanged(targetTeam, userId)

        return user.toSummaryResponse()
    }


    @Transactional(readOnly = true)
    fun requireById(id: UUID): Team =
        teamRepository.findDetailedById(id)
            ?: throw NoSuchElementException(
                "команда с id=$id не найдена",
            )

    @Transactional(readOnly = true)
    fun requireManagedTeam(
        id: UUID,
        jwt: Jwt,
    ): Team =
        requireById(id).also { team ->
            accessPolicy.checkCanActFor(
                ownerSsoSubject = team.project.manager.ssoSubject,
                jwt = jwt,
                message = "операция доступна только управляющему проектом или администратору",
            )
        }

    @Transactional(readOnly = true)
    fun requireCaptainManagerOrAdminTeam(
        id: UUID,
        jwt: Jwt,
    ): Team {
        val team = requireById(id)

        if (!accessPolicy.isAdmin(jwt)) {
            checkCaptainOrManagerAccess(
                team = team,
                ssoSubject = jwtService.getSubject(jwt),
            )
        }

        return team
    }

    @Transactional(readOnly = true)
    fun requireCaptainOrManagedTeam(
        id: UUID,
        ssoSubject: String,
    ): Team {
        val team = requireById(id)
        checkCaptainOrManagerAccess(team, ssoSubject)
        return team
    }

    fun checkCaptainOrManagerAccess(
        team: Team,
        ssoSubject: String,
    ) {
        if (team.project.manager.ssoSubject == ssoSubject) return

        val captain = teamMemberRepository
            .existsByTeamIdAndUserSsoSubjectAndMembershipRole(
                teamId = requireNotNull(team.id),
                ssoSubject = ssoSubject,
                membershipRole = TeamMemberRole.CAPTAIN,
            )

        if (!captain) {
            throw AccessDeniedException(
                "операция доступна только капитану команды или управляющему проектом",
            )
        }
    }

    fun checkMemberManagerOrAdminAccess(
        team: Team,
        jwt: Jwt,
    ) {
        if (accessPolicy.isAdmin(jwt)) return

        checkMemberOrManagerAccess(
            team = team,
            ssoSubject = jwtService.getSubject(jwt),
        )
    }

    fun checkMemberOrManagerAccess(
        team: Team,
        ssoSubject: String,
    ) {
        if (team.project.manager.ssoSubject == ssoSubject) return // manager

        val member = teamMemberRepository.existsByTeamIdAndUserSsoSubject(
            teamId = requireNotNull(team.id),
            ssoSubject = ssoSubject,
        )

        if (!member) {
            throw AccessDeniedException(
                "команда недоступна пользователю",
            )
        }
    }


    private fun requireVisibleTeam(
        id: UUID,
        jwt: Jwt,
    ): Team {
        val team = requireById(id)

        if (
            team.project.status == ProjectStatus.DRAFT &&
            !accessPolicy.canActFor(team.project.manager.ssoSubject, jwt)
        ) {
            throw AccessDeniedException(
                "команда чернового проекта доступна только управляющему",
            )
        }

        return team
    }

    private fun addMemberToTeam(
        team: Team,
        user: User,
    ) {
        checkMemberCanBeAdded(team, user)

        teamMemberRepository.save(
            TeamMember(
                team = team,
                user = user,
            ),
        )
    }

    private fun requireMembership(
        teamId: UUID,
        userId: UUID,
    ): TeamMember =
        teamMemberRepository.findByTeamIdAndUserId(
            teamId = teamId,
            userId = userId,
        ) ?: throw NoSuchElementException(
            "пользователь не состоит в указанной команде",
        )

    private fun checkCanKickMember(
        team: Team,
        targetMembership: TeamMember,
        actor: User,
        jwt: Jwt,
    ) {
        if (accessPolicy.isAdmin(jwt)) return
        if (team.project.manager.id == actor.id) return

        val actorMembership = requireMembership(
            teamId = requireNotNull(team.id),
            userId = requireNotNull(actor.id),
        )

        if (actorMembership.membershipRole != TeamMemberRole.CAPTAIN) {
            throw AccessDeniedException(
                "исключать участников может только капитан, управляющий проектом или администратор",
            )
        }

        if (targetMembership.membershipRole == TeamMemberRole.CAPTAIN) {
            throw AccessDeniedException(
                "капитан не может исключить другого капитана",
            )
        }
    }

    /**
     * Удаление из команды
     */
    private fun removeMemberFromTeam(
        teamId: UUID,
        userId: UUID,
    ) {
        val membership = teamMemberRepository.findByTeamIdAndUserId(
            teamId = teamId,
            userId = userId,
        ) ?: throw NoSuchElementException(
            "пользователь не состоит в указанной команде",
        )

        teamMemberRepository.delete(membership)
    }

    /**
     * Проверяем а можем ли мы вообще переместить пользователя в новую команду
     */
    private fun checkMemberCanBeAdded(
        team: Team,
        user: User,
    ) {
        check(user.id != team.project.manager.id) {
            "управляющего проекта нельзя добавить в его команду"
        }

        check(
            !teamMemberRepository.existsByTeamIdAndUserId(
                teamId = requireNotNull(team.id),
                userId = requireNotNull(user.id),
            ),
        ) {
            "пользователь уже состоит в целевой команде"
        }
    }

    private fun publishMembersChanged(
        team: Team,
        affectedUserId: UUID,
    ) {
        val teamId = requireNotNull(team.id)
        val projectId = requireNotNull(team.project.id)
        val recipientIds = buildSet {
            add(affectedUserId)
            add(requireNotNull(team.project.manager.id))
            addAll(teamMemberRepository.findUserIdsByTeamId(teamId))
        }

        realtimeEventPublisher.publish(
            type = RealtimeEventType.TEAM_MEMBERS_CHANGED,
            scope = RealtimeScope.PROJECT,
            scopeId = projectId,
            aggregateId = teamId,
            entityId = affectedUserId,
        )
        realtimeEventPublisher.publishToUsers(
            type = RealtimeEventType.TEAM_MEMBERS_CHANGED,
            userIds = recipientIds,
            aggregateId = teamId,
            entityId = affectedUserId,
        )
    }

}
