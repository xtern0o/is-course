package org.example.backendv2.service.task

import org.example.backendv2.dto.task.request.CreateTaskRequest
import org.example.backendv2.dto.task.request.UpdateTaskRequest
import org.example.backendv2.dto.task.response.TaskResponse
import org.example.backendv2.dto.task.response.TaskSummaryResponse
import org.example.backendv2.entity.Task
import org.example.backendv2.entity.toResponse
import org.example.backendv2.repository.TaskRepository
import org.example.backendv2.repository.AssignmentRepository
import org.example.backendv2.repository.projection.toResponse
import org.example.backendv2.service.access.AccessPolicy
import org.example.backendv2.service.project.ProjectService
import org.example.backendv2.service.user.UserService
import org.springframework.data.domain.Pageable
import org.springframework.data.domain.Slice
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

@Service
class TaskService(
    private val taskRepository: TaskRepository,
    private val assignmentRepository: AssignmentRepository,
    private val taskTemplateService: TaskTemplateService,
    private val projectService: ProjectService,
    private val userService: UserService,
    private val accessPolicy: AccessPolicy,
) {
    @PreAuthorize("isAuthenticated()")
    @Transactional
    fun create(
        projectId: UUID,
        jwt: Jwt,
        request: CreateTaskRequest,
    ): TaskResponse {
        val project = projectService.requireById(projectId)

        accessPolicy.checkOwner(
            ownerSsoSubject = project.manager.ssoSubject,
            jwt = jwt,
            message = "создавать задания может только управляющий проектом",
        )

        projectService.checkEditable(project)

        val template = taskTemplateService.requireById(request.templateId)
        val creator = userService.requireCurrentUser(jwt)

        val task = Task(
            project = project,
            template = template,
            createdBy = creator,
            title = request.title.trim(),
            instructions = request.instructions.trim(),
            deadlineAt = request.deadlineAt,
            executionMode = request.executionMode,
        )

        return taskRepository
            .saveAndFlush(task)
            .toResponse()
    }

    @Transactional(readOnly = true)
    fun getById(
        id: UUID,
        jwt: Jwt,
    ): TaskResponse =
        requireManagedTask(
            id = id,
            jwt = jwt,
        ).toResponse()

    @Transactional(readOnly = true)
    fun getByProjectId(
        projectId: UUID,
        jwt: Jwt,
        pageable: Pageable,
    ): Slice<TaskSummaryResponse> {
        projectService.requireManagedProject(
            id = projectId,
            jwt = jwt,
        )

        return taskRepository
            .findAllSummariesByProjectId(
                projectId = projectId,
                pageable = pageable,
            )
            .map { it.toResponse() }
    }

    @PreAuthorize("isAuthenticated()")
    @Transactional
    fun update(
        id: UUID,
        jwt: Jwt,
        request: UpdateTaskRequest,
    ): TaskResponse {
        val task = requireOwnedTask(id, jwt)

        projectService.checkEditable(task.project)

        if (task.executionMode != request.executionMode) {
            check(!assignmentRepository.existsByTaskId(id)) {
                "нельзя изменить режим уже назначенного задания"
            }
        }

        return task.apply {
            title = request.title.trim()
            instructions = request.instructions.trim()
            deadlineAt = request.deadlineAt
            executionMode = request.executionMode
        }.toResponse()
    }

    @PreAuthorize("isAuthenticated()")
    @Transactional
    fun delete(
        id: UUID,
        jwt: Jwt,
    ) {
        val task = requireManagedTask(
            id = id,
            jwt = jwt,
        )

        projectService.checkEditable(task.project)

        check(!assignmentRepository.existsByTaskId(id)) {
            "нельзя удалить задание, которое уже назначено команде"
        }

        taskRepository.delete(task)
    }

    @Transactional(readOnly = true)
    fun requireById(id: UUID): Task =
        taskRepository.findOneById(id)
            ?: throw NoSuchElementException(
                "задание с id=$id не найдено",
            )

    private fun requireManagedTask(
        id: UUID,
        jwt: Jwt,
    ): Task = requireById(id).also { task ->
        accessPolicy.checkCanActFor(
            ownerSsoSubject = task.project.manager.ssoSubject,
            jwt = jwt,
            message = "операция доступна только управляющему проектом или администратору",
        )
    }

    private fun requireOwnedTask(
        id: UUID,
        jwt: Jwt,
    ): Task = requireById(id).also { task ->
        accessPolicy.checkOwner(
            ownerSsoSubject = task.project.manager.ssoSubject,
            jwt = jwt,
            message = "изменять задание может только управляющий проектом",
        )
    }

}
