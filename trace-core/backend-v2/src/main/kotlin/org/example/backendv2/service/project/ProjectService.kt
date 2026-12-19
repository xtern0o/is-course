package org.example.backendv2.service.project

import org.example.backendv2.dto.project.request.CreateProjectRequest
import org.example.backendv2.dto.project.request.UpdateProjectRequest
import org.example.backendv2.dto.project.response.ProjectResponse
import org.example.backendv2.dto.project.response.ProjectSummaryResponse
import org.example.backendv2.entity.Project
import org.example.backendv2.entity.ProjectMilestone
import org.example.backendv2.entity.enums.ProjectStatus
import org.example.backendv2.entity.enums.ProjectType
import org.example.backendv2.entity.toResponse
import org.example.backendv2.repository.ProjectMilestoneRepository
import org.example.backendv2.repository.ProjectRepository
import org.example.backendv2.repository.projection.toResponse
import org.example.backendv2.service.access.AccessPolicy
import org.example.backendv2.service.jwt.JwtService
import org.example.backendv2.service.storage.StorageService
import org.example.backendv2.service.user.UserService
import org.slf4j.LoggerFactory
import org.springframework.data.domain.Pageable
import org.springframework.data.domain.Slice
import org.springframework.security.access.AccessDeniedException
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.time.Instant
import java.util.UUID


@Service
class ProjectService(
    private val projectRepository: ProjectRepository,
    private val milestoneRepository: ProjectMilestoneRepository,
    private val userService: UserService,
    private val jwtService: JwtService,
    private val accessPolicy: AccessPolicy,
    private val deletionTransactionService: ProjectDeletionTransactionService,
    private val storageService: StorageService,
) {
    @Transactional
    fun create(
        jwt: Jwt,
        request: CreateProjectRequest,
    ): ProjectResponse {
        val manager = userService.requireCurrentUser(jwt)

        val project = projectRepository.save(
            Project(
                name = request.name.trim(),
                description = request.description?.trim(),
                goal = request.goal?.trim(),
                type = request.type,
                manager = manager,
            ),
        )

        val milestones = request.milestones.mapIndexed { index, milestone ->
            ProjectMilestone(
                project = project,
                title = milestone.title.trim(),
                description = milestone.description?.trim(),
                position = index,
            )
        }

        milestoneRepository.saveAll(milestones)
        projectRepository.flush()

        return project.toResponse()
    }

    @Transactional(readOnly = true)
    fun getById(
        id: UUID,
        jwt: Jwt,
    ): ProjectResponse {
        val project = requireById(id)

        if (
            project.status == ProjectStatus.DRAFT &&
            !accessPolicy.canActFor(project.manager.ssoSubject, jwt)
        ) {
            throw AccessDeniedException(
                "черновик доступен только управляющему проекта",
            )
        }

        return project.toResponse()
    }

    @Transactional(readOnly = true)
    fun getAvailable(
        query: String?,
        type: ProjectType?,
        pageable: Pageable,
    ): Slice<ProjectSummaryResponse> {
        val normalizedQuery = query
            ?.trim()
            ?.takeIf { it.isNotEmpty() }
            .orEmpty()

        return projectRepository
            .findAvailable(
                status = ProjectStatus.ACTIVE,
                query = normalizedQuery,
                type = type,
                pageable = pageable,
            )
            .map { it.toResponse() }
    }

    @Transactional(readOnly = true)
    fun getManagedByCurrentUser(jwt: Jwt, pageable: Pageable): Slice<ProjectSummaryResponse> =
        projectRepository
            .findAllProjectedByManagerSsoSubjectOrderByCreatedAtDesc(
                ssoSubject = jwtService.getSubject(jwt),
                pageable = pageable,
            )
            .map { it.toResponse() }

    @Transactional(readOnly = true)
    fun getParticipatingByCurrentUser(
        jwt: Jwt,
        pageable: Pageable,
    ): Slice<ProjectSummaryResponse> =
        projectRepository
            .findParticipatingByUserSsoSubject(
                ssoSubject = jwtService.getSubject(jwt),
                excludedStatus = ProjectStatus.DRAFT,
                pageable = pageable,
            )
            .map { it.toResponse() }

    /**
     * Обновить информацию о проекте, если это возможно
     */
    @Transactional
    fun update(id: UUID, jwt: Jwt, request: UpdateProjectRequest): ProjectResponse {
        val project = requireManagedProject(
            id = id,
            jwt = jwt,
        )

        checkEditable(project)

        return project.apply {
            name = request.name.trim()
            description = request.description?.trim()
            goal = request.goal?.trim()
        }.toResponse()
    }

    /**
     * Активировать проект, находящийся в состоянии черновика или архива
     */
    @Transactional
    fun activate(id: UUID, jwt: Jwt): ProjectResponse {
        val project = requireManagedProject(
            id = id,
            jwt = jwt,
        )

        check(project.status == ProjectStatus.DRAFT || project.status == ProjectStatus.ARCHIVED) {
            "активировать можно только черновик проекта или тот, что заархивирован"
        }

        return project.apply {
            status = ProjectStatus.ACTIVE
            completedAt = null
        }.toResponse()
    }

    /**
     * Пометить активный проект завершенным
     */
    @Transactional
    fun complete(id: UUID, jwt: Jwt): ProjectResponse {
        val project = requireManagedProject(
            id = id,
            jwt = jwt,
        )

        check(project.status == ProjectStatus.ACTIVE) {
            "завершить можно только активный проект"
        }

        project.status = ProjectStatus.COMPLETED
        project.completedAt = Instant.now()

        return project.toResponse()
    }

    /**
     * Заархивировать проект, если это вохможно
     */
    @Transactional
    fun archive(id: UUID, jwt: Jwt): ProjectResponse {
        val project = requireManagedProject(
            id = id,
            jwt = jwt,
        )

        check(project.status != ProjectStatus.ARCHIVED) {
            "проект уже находится в архиве"
        }

        project.status = ProjectStatus.ARCHIVED
        return project.toResponse()
    }

    /**
     * Удалить архивированный проект вместе со связанными данными
     */
    fun delete(id: UUID, jwt: Jwt) {
        val objectKeys = deletionTransactionService.delete(
            id = id,
            jwt = jwt,
        )

        objectKeys.forEach { objectKey ->
            runCatching {
                storageService.delete(objectKey)
            }.onFailure { exception ->
                logger.error(
                    "Не удалось удалить вложение {} удалённого проекта {}",
                    objectKey,
                    id,
                    exception,
                )
            }
        }
    }

    @Transactional(readOnly = true)
    fun requireById(id: UUID): Project =
        projectRepository.findDetailedById(id)
            ?: throw NoSuchElementException(
                "проект с id=$id не найден",
            )

    @Transactional(readOnly = true)
    fun requireManagedProject(id: UUID, jwt: Jwt): Project =
        requireById(id).also { project ->
            accessPolicy.checkCanActFor(
                ownerSsoSubject = project.manager.ssoSubject,
                jwt = jwt,
                message = "операция доступна только управляющему проектом или администратору",
            )
        }

    fun checkEditable(project: Project) {
        check(
            project.status == ProjectStatus.DRAFT ||
                    project.status == ProjectStatus.ACTIVE,
        ) {
            "завершённый или архивный проект нельзя редактировать"
        }
    }

    fun checkActive(project: Project) {
        check(project.status == ProjectStatus.ACTIVE) {
            "операция доступна только в активном проекте"
        }
    }

    fun checkManaged(
        project: Project,
        jwt: Jwt,
    ) {
        accessPolicy.checkCanActFor(
            ownerSsoSubject = project.manager.ssoSubject,
            jwt = jwt,
            message = "операция доступна только управляющему проектом или администратору",
        )
    }

    private companion object {
        val logger = LoggerFactory.getLogger(ProjectService::class.java)
    }
}
