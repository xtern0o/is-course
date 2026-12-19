package org.example.backendv2.service.team

import org.example.backendv2.dto.team_application.request.CreateTeamApplicationRequest
import org.example.backendv2.dto.team_application.request.RejectTeamApplicationRequest
import org.example.backendv2.dto.team_application.response.TeamApplicationResponse
import org.example.backendv2.entity.TeamApplication
import org.example.backendv2.entity.enums.ApplicationStatus
import org.example.backendv2.entity.enums.TeamMemberRole
import org.example.backendv2.entity.toResponse
import org.example.backendv2.repository.TeamApplicationRepository
import org.example.backendv2.repository.TeamMemberRepository
import org.example.backendv2.service.jwt.JwtService
import org.example.backendv2.service.project.ProjectService
import org.example.backendv2.service.realtime.RealtimeEventPublisher
import org.example.backendv2.service.realtime.RealtimeEventType
import org.example.backendv2.service.realtime.RealtimeScope
import org.example.backendv2.service.user.UserService
import org.springframework.data.domain.Pageable
import org.springframework.data.domain.Slice
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

@Service
class TeamApplicationService(
    private val teamApplicationRepository: TeamApplicationRepository,
    private val teamMemberRepository: TeamMemberRepository,
    private val teamService: TeamService,
    private val projectService: ProjectService,
    private val userService: UserService,
    private val jwtService: JwtService,
    private val realtimeEventPublisher: RealtimeEventPublisher,
) {
    /**
     * Создание заявки в команду
     */
    @PreAuthorize("isAuthenticated()")
    @Transactional
    fun create(
        teamId: UUID,
        jwt: Jwt,
        request: CreateTeamApplicationRequest,
    ): TeamApplicationResponse {
        val team = teamService.requireById(teamId)
        val applicant = userService.requireCurrentUser(jwt)
        val applicantId = requireNotNull(applicant.id)

        projectService.checkActive(team.project)

        check(team.project.manager.id != applicantId) {
            "управляющий проекта не может подать заявку в собственную команду"
        }

        check(team.recruitmentOpen) {
            "набор в команду закрыт"
        }

        check(
            !teamMemberRepository.existsByTeamIdAndUserId(
                teamId = teamId,
                userId = applicantId,
            ),
        ) {
            "пользователь уже состоит в этой команде"
        }

        check(
            !teamApplicationRepository.existsByTeamIdAndApplicantIdAndStatus(
                teamId = teamId,
                applicantId = applicantId,
                status = ApplicationStatus.PENDING,
            ),
        ) {
            "у пользователя уже есть активная заявка в эту команду"
        }

        val application = TeamApplication(
            team = team,
            applicant = applicant,
            message = request.message?.trim(),
        )

        val savedApplication = teamApplicationRepository.saveAndFlush(application)

        publishApplicationChanged(savedApplication)
        return savedApplication.toResponse()
    }

    /**
     * Посмотреть все заявки текущего пользователя
     */
    @PreAuthorize("isAuthenticated()")
    @Transactional(readOnly = true)
    fun getCurrentUserApplications(
        jwt: Jwt,
        pageable: Pageable,
    ): Slice<TeamApplicationResponse> =
        teamApplicationRepository
            .findAllByApplicantSsoSubjectOrderByCreatedAtDesc(
                ssoSubject = jwtService.getSubject(jwt),
                pageable = pageable,
            )
            .map { it.toResponse() }

    /**
     * Получить список заявок в разные команды проекта
     */
    @PreAuthorize("isAuthenticated()")
    @Transactional(readOnly = true)
    fun getByProjectId(
        projectId: UUID,
        status: ApplicationStatus?,
        jwt: Jwt,
        pageable: Pageable,
    ): Slice<TeamApplicationResponse> {
        projectService.requireManagedProject(
            id = projectId,
            jwt = jwt,
        )

        val applications = if (status == null) {
            teamApplicationRepository
                .findAllByTeamProjectIdOrderByCreatedAtDesc(
                    projectId = projectId,
                    pageable = pageable,
                )
        } else {
            teamApplicationRepository
                .findAllByTeamProjectIdAndStatusOrderByCreatedAtDesc(
                    projectId = projectId,
                    status = status,
                    pageable = pageable,
                )
        }

        return applications.map { it.toResponse() }
    }

    /**
     * Получить историю заявок в команду
     */
    @PreAuthorize("isAuthenticated()")
    @Transactional(readOnly = true)
    fun getByTeamId(
        teamId: UUID,
        status: ApplicationStatus?,
        jwt: Jwt,
        pageable: Pageable,
    ): Slice<TeamApplicationResponse> {
        teamService.requireCaptainManagerOrAdminTeam(
            id = teamId,
            jwt = jwt,
        )

        val applications = if (status == null) {
            teamApplicationRepository
                .findAllByTeamIdOrderByCreatedAtDesc(
                    teamId = teamId,
                    pageable = pageable,
                )
        } else {
            teamApplicationRepository
                .findAllByTeamIdAndStatusOrderByCreatedAtDesc(
                    teamId = teamId,
                    status = status,
                    pageable = pageable,
                )
        }

        return applications.map { it.toResponse() }
    }

    /**
     * Отозвать заявку, которую ещё не рассмотрели
     */
    @PreAuthorize("isAuthenticated()")
    @Transactional
    fun withdraw(
        id: UUID,
        jwt: Jwt,
    ) {
        val application = requireById(id)

        check(application.applicant.ssoSubject == jwtService.getSubject(jwt)) {
            "отозвать можно только собственную заявку"
        }

        check(application.status == ApplicationStatus.PENDING) {
            "отозвать можно только нерассмотренную заявку"
        }

        teamApplicationRepository.delete(application)
        publishApplicationChanged(application)
    }

    @PreAuthorize("isAuthenticated()")
    @Transactional
    fun accept(
        id: UUID,
        jwt: Jwt,
    ): TeamApplicationResponse {
        val reviewer = userService.requireCurrentUser(jwt)

        teamApplicationRepository.reviewTeamApplication(
            applicationId = id,
            reviewerId = requireNotNull(reviewer.id),
            decision = ApplicationStatus.ACCEPTED.name,
            reviewComment = null,
        )

        val application = requireById(id)
        publishApplicationChanged(application)
        publishMembersChanged(application)
        return application.toResponse()
    }

    @PreAuthorize("isAuthenticated()")
    @Transactional
    fun reject(
        id: UUID,
        jwt: Jwt,
        request: RejectTeamApplicationRequest,
    ): TeamApplicationResponse {
        val reviewer = userService.requireCurrentUser(jwt)

        teamApplicationRepository.reviewTeamApplication(
            applicationId = id,
            reviewerId = requireNotNull(reviewer.id),
            decision = ApplicationStatus.REJECTED.name,
            reviewComment = request.reviewComment,
        )

        val application = requireById(id)
        publishApplicationChanged(application)
        return application.toResponse()
    }

    private fun requireById(id: UUID) =
        teamApplicationRepository.findOneById(id)
            ?: throw NoSuchElementException(
                "заявка с id=$id не найдена",
            )

    private fun publishApplicationChanged(application: TeamApplication) {
        val teamId = requireNotNull(application.team.id)
        val projectId = requireNotNull(application.team.project.id)
        val applicationId = requireNotNull(application.id)
        val recipientIds = buildSet {
            add(requireNotNull(application.applicant.id))
            add(requireNotNull(application.team.project.manager.id))
            addAll(
                teamMemberRepository.findUserIdsByTeamIdAndMembershipRole(
                    teamId = teamId,
                    membershipRole = TeamMemberRole.CAPTAIN,
                ),
            )
        }

        realtimeEventPublisher.publish(
            type = RealtimeEventType.TEAM_APPLICATIONS_CHANGED,
            scope = RealtimeScope.PROJECT,
            scopeId = projectId,
            aggregateId = teamId,
            entityId = applicationId,
        )
        realtimeEventPublisher.publishToUsers(
            type = RealtimeEventType.TEAM_APPLICATIONS_CHANGED,
            userIds = recipientIds,
            aggregateId = teamId,
            entityId = applicationId,
        )
    }

    private fun publishMembersChanged(application: TeamApplication) {
        val teamId = requireNotNull(application.team.id)
        val projectId = requireNotNull(application.team.project.id)
        val applicantId = requireNotNull(application.applicant.id)
        val recipientIds = buildSet {
            add(applicantId)
            add(requireNotNull(application.team.project.manager.id))
            addAll(teamMemberRepository.findUserIdsByTeamId(teamId))
        }

        realtimeEventPublisher.publish(
            type = RealtimeEventType.TEAM_MEMBERS_CHANGED,
            scope = RealtimeScope.PROJECT,
            scopeId = projectId,
            aggregateId = teamId,
            entityId = applicantId,
        )
        realtimeEventPublisher.publishToUsers(
            type = RealtimeEventType.TEAM_MEMBERS_CHANGED,
            userIds = recipientIds,
            aggregateId = teamId,
            entityId = applicantId,
        )
    }
}
