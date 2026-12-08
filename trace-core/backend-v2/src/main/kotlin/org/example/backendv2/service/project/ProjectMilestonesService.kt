package org.example.backendv2.service.project

import org.example.backendv2.dto.project_milestone.request.ReorderProjectMilestonesRequest
import org.example.backendv2.dto.project_milestone.request.UpsertProjectMilestoneRequest
import org.example.backendv2.dto.project_milestone.response.ProjectMilestoneResponse
import org.example.backendv2.dto.project_milestone.response.ProjectProgressResponse
import org.example.backendv2.entity.ProjectMilestone
import org.example.backendv2.entity.enums.ProjectStatus
import org.example.backendv2.entity.toResponse
import org.example.backendv2.repository.ProjectMilestoneRepository
import org.example.backendv2.service.jwt.JwtService
import org.example.backendv2.service.realtime.RealtimeEventPublisher
import org.example.backendv2.service.realtime.RealtimeEventType
import org.example.backendv2.service.realtime.RealtimeScope
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.time.Instant
import java.util.UUID

@Service
class ProjectMilestonesService(
    private val milestoneRepository: ProjectMilestoneRepository,
    private val projectService: ProjectService,
    private val jwtService: JwtService,
    private val realtimeEventPublisher: RealtimeEventPublisher,
) {
    @PreAuthorize("isAuthenticated()")
    @Transactional
    fun create(
        projectId: UUID,
        request: UpsertProjectMilestoneRequest,
        jwt: Jwt,
    ): ProjectMilestoneResponse {
        val project = projectService.requireManagedProject(
            id = projectId,
            ssoSubject = jwtService.getSubject(jwt),
        )

        projectService.checkEditable(project)

        val position = milestoneRepository.findMaxPositionByProjectId(projectId)
            ?.plus(1)
            ?: 0

        val milestone = milestoneRepository.saveAndFlush(
            ProjectMilestone(
                project = project,
                title = request.title.trim(),
                description = request.description?.trim(),
                position = position,
            ),
        )

        publishMilestonesChanged(projectId, milestone.id)
        return milestone.toResponse()
    }

    @PreAuthorize("isAuthenticated()")
    @Transactional
    fun createAll(
        projectId: UUID,
        requests: List<UpsertProjectMilestoneRequest>,
        jwt: Jwt,
    ): List<ProjectMilestoneResponse> {
        val project = projectService.requireManagedProject(
            id = projectId,
            ssoSubject = jwtService.getSubject(jwt),
        )

        projectService.checkEditable(project)

        val firstPosition = milestoneRepository
            .findMaxPositionByProjectId(projectId)
            ?.plus(1)
            ?: 0

        val milestones = requests.mapIndexed { index, request ->
            ProjectMilestone(
                project = project,
                title = request.title.trim(),
                description = request.description?.trim(),
                position = firstPosition + index,
            )
        }

        val savedMilestones = milestoneRepository
            .saveAllAndFlush(milestones)

        publishMilestonesChanged(projectId)
        return savedMilestones.map { it.toResponse() }
    }

    @PreAuthorize("isAuthenticated()")
    @Transactional
    fun update(
        id: UUID,
        request: UpsertProjectMilestoneRequest,
        jwt: Jwt,
    ): ProjectMilestoneResponse {
        val milestone = requireManagedMilestone(
            id = id,
            ssoSubject = jwtService.getSubject(jwt),
        )

        projectService.checkEditable(milestone.project)

        val updatedMilestone = milestone.apply {
            title = request.title.trim()
            description = request.description?.trim()
        }

        publishMilestonesChanged(
            projectId = requireNotNull(milestone.project.id),
            entityId = milestone.id,
        )
        return updatedMilestone.toResponse()
    }

    @PreAuthorize("isAuthenticated()")
    @Transactional
    fun setCompleted(
        id: UUID,
        completed: Boolean,
        jwt: Jwt,
    ): ProjectMilestoneResponse {
        val milestone = requireManagedMilestone(
            id = id,
            ssoSubject = jwtService.getSubject(jwt),
        )

        projectService.checkEditable(milestone.project)

        val updatedMilestone = milestone.apply {
            this.completed = completed
            completedAt = if (completed) Instant.now() else null
        }

        publishMilestonesChanged(
            projectId = requireNotNull(milestone.project.id),
            entityId = milestone.id,
        )
        return updatedMilestone.toResponse()
    }

    @PreAuthorize("isAuthenticated()")
    @Transactional(readOnly = true)
    fun getById(
        id: UUID,
        jwt: Jwt,
    ): ProjectMilestoneResponse {
        val milestone = requireById(id)

        projectService.getById(
            id = requireNotNull(milestone.project.id),
            jwt = jwt,
        )

        return milestone.toResponse()
    }

    @PreAuthorize("isAuthenticated()")
    @Transactional(readOnly = true)
    fun getProgress(
        projectId: UUID,
        jwt: Jwt,
    ): ProjectProgressResponse {
        projectService.getById(projectId, jwt)

        val milestones = milestoneRepository.findAllByProjectIdOrderByPositionAsc(projectId)

        val completedCount = milestones.count(ProjectMilestone::completed)
        val totalCount = milestones.size

        val progressPercent = if (totalCount == 0) {
            0
        } else {
            completedCount * 100 / totalCount
        }

        return ProjectProgressResponse(
            completedCount = completedCount,
            totalCount = totalCount,
            progressPercent = progressPercent,
            currentMilestone = milestones
                .firstOrNull { !it.completed }
                ?.toResponse(),
            milestones = milestones.map(ProjectMilestone::toResponse),
        )
    }

    @PreAuthorize("isAuthenticated()")
    @Transactional
    fun reorder(
        projectId: UUID,
        request: ReorderProjectMilestonesRequest,
        jwt: Jwt,
    ): List<ProjectMilestoneResponse> {
        val project = projectService.requireManagedProject(
            id = projectId,
            ssoSubject = jwtService.getSubject(jwt),
        )

        projectService.checkEditable(project)

        val milestones = milestoneRepository.findAllByProjectIdOrderByPositionAsc(projectId)

        val requestedIds = request.milestoneIds

        check(requestedIds.size == requestedIds.toSet().size) {
            "этап не должен присутствовать в порядке несколько раз"
        }

        val milestonesById = milestones.associateBy {
            requireNotNull(it.id)
        }

        check(requestedIds.toSet() == milestonesById.keys) {
            "необходимо передать все этапы проекта"
        }

        applyOrder(milestones, requestedIds,)

        publishMilestonesChanged(projectId)

        return requestedIds.map { id ->
            milestonesById.getValue(id).toResponse()
        }
    }

    @PreAuthorize("isAuthenticated()")
    @Transactional
    fun delete(
        id: UUID,
        jwt: Jwt,
    ) {
        val milestone = requireManagedMilestone(
            id = id,
            ssoSubject = jwtService.getSubject(jwt),
        )

        val project = milestone.project
        projectService.checkEditable(project)

        milestoneRepository.delete(milestone)
        milestoneRepository.flush()

        val remainingMilestones = milestoneRepository
            .findAllByProjectIdOrderByPositionAsc(
                requireNotNull(project.id),
            )

        applyOrder(
            milestones = remainingMilestones,
            orderedIds = remainingMilestones.map {
                requireNotNull(it.id)
            },
        )

        publishMilestonesChanged(
            projectId = requireNotNull(project.id),
            entityId = id,
        )
    }


    @Transactional(readOnly = true)
    fun requireById(id: UUID): ProjectMilestone =
        milestoneRepository.findOneById(id)
            ?: throw NoSuchElementException(
                "этап проекта с id=$id не найден",
            )

    private fun requireManagedMilestone(
        id: UUID,
        ssoSubject: String,
    ): ProjectMilestone =
        requireById(id).also { milestone ->
            projectService.checkManaged(
                project = milestone.project,
                ssoSubject = ssoSubject,
            )
        }

    /**
     * Сначала переносит позиции во временный свободный диапазон,
     * чтобы не нарушить UNIQUE(project_id, position) при перестановке.
     */
    private fun applyOrder(
        milestones: List<ProjectMilestone>,
        orderedIds: List<UUID>,
    ) {
        if (milestones.isEmpty()) return

        val milestonesById = milestones.associateBy {
            requireNotNull(it.id)
        }

        val temporaryPosition = milestones.maxOf {
            it.position
        } + 1

        milestones.forEachIndexed { index, milestone ->
            milestone.position = temporaryPosition + index
        }
        milestoneRepository.flush()

        orderedIds.forEachIndexed { position, id ->
            milestonesById.getValue(id).position = position
        }
        milestoneRepository.flush()
    }

    @PreAuthorize("isAuthenticated()")
    @Transactional
    fun replaceAll(
        projectId: UUID,
        requests: List<UpsertProjectMilestoneRequest>,
        jwt: Jwt,
    ): List<ProjectMilestoneResponse> {
        val project = projectService.requireManagedProject(
            id = projectId,
            ssoSubject = jwtService.getSubject(jwt),
        )

        milestoneRepository.deleteAllByProjectId(projectId)
        milestoneRepository.flush()

        val milestones = requests.mapIndexed { position, request ->
            ProjectMilestone(
                project = project,
                title = request.title.trim(),
                description = request.description?.trim(),
                position = position,
            )
        }

        val savedMilestones = milestoneRepository
            .saveAllAndFlush(milestones)

        publishMilestonesChanged(projectId)
        return savedMilestones.map { it.toResponse() }
    }

    private fun publishMilestonesChanged(
        projectId: UUID,
        entityId: UUID? = null,
    ) {
        realtimeEventPublisher.publish(
            type = RealtimeEventType.MILESTONES_CHANGED,
            scope = RealtimeScope.PROJECT,
            scopeId = projectId,
            aggregateId = projectId,
            entityId = entityId,
        )
    }
}
