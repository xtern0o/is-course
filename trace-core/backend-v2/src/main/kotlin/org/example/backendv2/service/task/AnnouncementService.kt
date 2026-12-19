package org.example.backendv2.service.task

import org.example.backendv2.dto.announcement.request.CreateAnnouncementRequest
import org.example.backendv2.dto.announcement.response.AnnouncementResponse
import org.example.backendv2.entity.Announcement
import org.example.backendv2.entity.Task
import org.example.backendv2.entity.enums.TeamMemberRole
import org.example.backendv2.entity.toResponse
import org.example.backendv2.repository.AnnouncementRepository
import org.example.backendv2.repository.TeamMemberRepository
import org.example.backendv2.service.access.AccessPolicy
import org.example.backendv2.service.jwt.JwtService
import org.example.backendv2.service.project.ProjectService
import org.example.backendv2.service.realtime.RealtimeEventPublisher
import org.example.backendv2.service.realtime.RealtimeEventType
import org.example.backendv2.service.realtime.RealtimeScope
import org.example.backendv2.service.team.TeamService
import org.example.backendv2.service.user.UserService
import org.springframework.data.domain.Pageable
import org.springframework.data.domain.Slice
import org.springframework.security.access.AccessDeniedException
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

@Service
class AnnouncementService(
    private val announcementRepository: AnnouncementRepository,
    private val teamMemberRepository: TeamMemberRepository,
    private val taskService: TaskService,
    private val teamService: TeamService,
    private val projectService: ProjectService,
    private val userService: UserService,
    private val jwtService: JwtService,
    private val accessPolicy: AccessPolicy,
    private val realtimeEventPublisher: RealtimeEventPublisher,
) {
    @PreAuthorize("isAuthenticated()")
    @Transactional
    fun create(
        taskId: UUID,
        request: CreateAnnouncementRequest,
        jwt: Jwt,
    ): AnnouncementResponse {
        val task = taskService.requireById(taskId)
        val ssoSubject = jwtService.getSubject(jwt)

        checkCanPublish(
            task = task,
            ssoSubject = ssoSubject,
        )

        projectService.checkActive(task.project)

        val announcement = Announcement(
            task = task,
            author = userService.requireCurrentUser(jwt),
            title = request.title.trim(),
            content = request.content.trim(),
        )

        val savedAnnouncement = announcementRepository
            .saveAndFlush(announcement)

        realtimeEventPublisher.publish(
            type = RealtimeEventType.ANNOUNCEMENTS_CHANGED,
            scope = RealtimeScope.PROJECT,
            scopeId = requireNotNull(task.project.id),
            aggregateId = taskId,
            entityId = requireNotNull(savedAnnouncement.id),
        )

        return savedAnnouncement.toResponse()
    }

    @PreAuthorize("isAuthenticated()")
    @Transactional(readOnly = true)
    fun getById(
        id: UUID,
        jwt: Jwt,
    ): AnnouncementResponse {
        val announcement = announcementRepository.findOneById(id)
            ?: throw NoSuchElementException(
                "объявление с id=$id не найдено",
            )

        checkCanRead(
            task = announcement.task,
            jwt = jwt,
        )

        return announcement.toResponse()
    }

    @PreAuthorize("isAuthenticated()")
    @Transactional(readOnly = true)
    fun getByTaskId(
        taskId: UUID,
        pageable: Pageable,
        jwt: Jwt,
    ): Slice<AnnouncementResponse> {
        val task = taskService.requireById(taskId)

        checkCanRead(
            task = task,
            jwt = jwt,
        )

        return announcementRepository
            .findAllByTaskIdOrderByCreatedAtDesc(
                taskId = taskId,
                pageable = pageable,
            )
            .map { it.toResponse() }
    }

    @PreAuthorize("isAuthenticated()")
    @Transactional(readOnly = true)
    fun getByTeamId(
        teamId: UUID,
        pageable: Pageable,
        jwt: Jwt,
    ): Slice<AnnouncementResponse> {
        val team = teamService.requireById(teamId)

        teamService.checkMemberManagerOrAdminAccess(
            team = team,
            jwt = jwt,
        )

        return announcementRepository
            .findAllByTeamId(
                teamId = teamId,
                pageable = pageable,
            )
            .map { it.toResponse() }
    }

    /**
     * Публиковать может управляющий, создатель задания или капитан назначенной команды
     */
    private fun checkCanPublish(
        task: Task,
        ssoSubject: String,
    ) {
        val creator = task.createdBy.ssoSubject == ssoSubject
        val manager = task.project.manager.ssoSubject == ssoSubject

        if (creator || manager) return

        val captain = teamMemberRepository
            .existsByTaskIdAndUserSsoSubjectAndMembershipRole(
                taskId = requireNotNull(task.id),
                ssoSubject = ssoSubject,
                membershipRole = TeamMemberRole.CAPTAIN,
            )

        if (!captain) {
            throw AccessDeniedException(
                "публиковать объявления может только создатель задания " +
                    "управляющий проектом или капитан назначенной команды",
            )
        }
    }

    /**
     * Читать может управляющий, создатель задания или участник назначенной команды
     */
    private fun checkCanRead(
        task: Task,
        jwt: Jwt,
    ) {
        if (accessPolicy.isAdmin(jwt)) return

        val ssoSubject = jwtService.getSubject(jwt)
        val creator = task.createdBy.ssoSubject == ssoSubject
        val manager = task.project.manager.ssoSubject == ssoSubject

        if (creator || manager) return

        val assignedTeamMember = teamMemberRepository.existsByTaskIdAndUserSsoSubject(
            taskId = requireNotNull(task.id),
            ssoSubject = ssoSubject,
        )

        if (!assignedTeamMember) {
            throw AccessDeniedException(
                "объявления задания недоступны пользователю",
            )
        }
    }
}
