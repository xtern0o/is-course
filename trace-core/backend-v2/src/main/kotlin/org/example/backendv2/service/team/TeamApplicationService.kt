package org.example.backendv2.service.team

import org.example.backendv2.dto.team_application.request.CreateTeamApplicationRequest
import org.example.backendv2.dto.team_application.request.RejectTeamApplicationRequest
import org.example.backendv2.dto.team_application.response.TeamApplicationResponse
import org.example.backendv2.entity.TeamApplication
import org.example.backendv2.entity.enums.ApplicationStatus
import org.example.backendv2.entity.enums.ProjectStatus
import org.example.backendv2.entity.toResponse
import org.example.backendv2.repository.TeamApplicationRepository
import org.example.backendv2.repository.TeamMemberRepository
import org.example.backendv2.service.jwt.JwtService
import org.example.backendv2.service.project.ProjectService
import org.example.backendv2.service.team.TeamService
import org.example.backendv2.service.user.UserService
import org.springframework.data.domain.Pageable
import org.springframework.data.domain.Slice
import org.springframework.security.access.AccessDeniedException
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.time.Instant
import java.util.UUID

@Service
class TeamApplicationService(
    private val teamApplicationRepository: TeamApplicationRepository,
    private val teamMemberRepository: TeamMemberRepository,
    private val teamService: TeamService,
    private val projectService: ProjectService,
    private val userService: UserService,
    private val jwtService: JwtService,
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

        check(team.project.status == ProjectStatus.ACTIVE) {
            "подать заявку можно только в команду активного проекта"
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

        return teamApplicationRepository
            .save(application)
            .toResponse()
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
            ssoSubject = jwtService.getSubject(jwt),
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
        teamService.requireManagedTeam(
            id = teamId,
            ssoSubject = jwtService.getSubject(jwt),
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

    @PreAuthorize("isAuthenticated()")
    @Transactional
    fun accept(
        id: UUID,
        jwt: Jwt,
    ): TeamApplicationResponse {
        val application = requirePendingManagedApplication(
            id = id,
            ssoSubject = jwtService.getSubject(jwt),
        )

        check(application.team.project.status == ProjectStatus.ACTIVE) {
            "принять заявку можно только в активном проекте"
        }

        val reviewer = userService.requireCurrentUser(jwt)

        teamService.addMember(
            teamId = requireNotNull(application.team.id),
            userId = requireNotNull(application.applicant.id),
            jwt = jwt,
        )

        return application.apply {
            status = ApplicationStatus.ACCEPTED
            reviewedAt = Instant.now()
            reviewedBy = reviewer
        }.toResponse()
    }

    @Transactional
    fun reject(
        id: UUID,
        jwt: Jwt,
        request: RejectTeamApplicationRequest,
    ): TeamApplicationResponse {
        val application = requirePendingManagedApplication(
            id = id,
            ssoSubject = jwtService.getSubject(jwt),
        )

        val reviewer = userService.requireCurrentUser(jwt)

        return application.apply {
            status = ApplicationStatus.REJECTED
            reviewComment = request.reviewComment?.trim()
            reviewedAt = Instant.now()
            reviewedBy = reviewer
        }.toResponse()
    }

    private fun requirePendingManagedApplication(
        id: UUID,
        ssoSubject: String,
    ): TeamApplication {
        val application = teamApplicationRepository.findOneById(id)
            ?: throw NoSuchElementException(
                "заявка с id=$id не найдена",
            )

        if (application.team.project.manager.ssoSubject != ssoSubject) {
            throw AccessDeniedException(
                "рассматривать заявку может только управляющий проектом",
            )
        }

        check(application.status == ApplicationStatus.PENDING) {
            "заявка уже рассмотрена"
        }

        return application
    }
}