package org.example.backendv2.service.task

import org.example.backendv2.dto.task_template.request.UpsertTaskParameterRequest
import org.example.backendv2.dto.task_template.request.UpsertTaskTemplateRequest
import org.example.backendv2.dto.task_template.response.TaskTemplateResponse
import org.example.backendv2.dto.task_template.response.TaskTemplateSummaryResponse
import org.example.backendv2.entity.TaskParameter
import org.example.backendv2.entity.TaskTemplate
import org.example.backendv2.entity.User
import org.example.backendv2.entity.enums.UserRole
import org.example.backendv2.entity.toResponse
import org.example.backendv2.entity.toSummaryResponse
import org.example.backendv2.repository.ProjectRepository
import org.example.backendv2.repository.TaskParameterRepository
import org.example.backendv2.repository.TaskRepository
import org.example.backendv2.repository.TaskTemplateRepository
import org.example.backendv2.service.jwt.JwtService
import org.example.backendv2.service.user.UserService
import org.springframework.data.domain.Pageable
import org.springframework.data.domain.Slice
import org.springframework.security.access.AccessDeniedException
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

@Service
class TaskTemplateService(
    private val taskTemplateRepository: TaskTemplateRepository,
    private val taskParameterRepository: TaskParameterRepository,
    private val taskRepository: TaskRepository,
    private val projectRepository: ProjectRepository,
    private val userService: UserService,
    private val jwtService: JwtService,
) {
    @Transactional
    fun create(
        jwt: Jwt,
        request: UpsertTaskTemplateRequest,
    ): TaskTemplateResponse {
        val creator = userService.requireCurrentUser(jwt)

        checkCreationPermission(creator)
        checkUniqueParameterNames(request.parameters)

        val template = taskTemplateRepository.save(
            TaskTemplate(
                createdBy = creator,
                title = request.title.trim(),
                description = request.description?.trim(),
                expectedResult = request.expectedResult?.trim(),
            ),
        )

        val parameters = saveParameters(
            template = template,
            requests = request.parameters,
        )

        return template.toResponse(parameters)
    }

    @Transactional(readOnly = true)
    fun getById(id: UUID): TaskTemplateResponse {
        val template = requireById(id)
        val parameters = taskParameterRepository
            .findAllByTemplateIdOrderByNameAsc(id)

        return template.toResponse(parameters)
    }

    @Transactional(readOnly = true)
    fun requireById(id: UUID): TaskTemplate =
        taskTemplateRepository.findOneById(id)
            ?: throw NoSuchElementException(
                "шаблон задания с id=$id не найден",
            )

    @Transactional(readOnly = true)
    fun getAvailable(
        pageable: Pageable,
    ): Slice<TaskTemplateSummaryResponse> =
        taskTemplateRepository
            .findAllByOrderByCreatedAtDesc(pageable)
            .map { it.toSummaryResponse() }

    @Transactional(readOnly = true)
    fun getCreatedByCurrentUser(
        jwt: Jwt,
        pageable: Pageable,
    ): Slice<TaskTemplateSummaryResponse> =
        taskTemplateRepository
            .findAllByCreatedBySsoSubjectOrderByCreatedAtDesc(
                ssoSubject = jwtService.getSubject(jwt),
                pageable = pageable,
            )
            .map { it.toSummaryResponse() }

    @Transactional
    fun update(
        id: UUID,
        jwt: Jwt,
        request: UpsertTaskTemplateRequest,
    ): TaskTemplateResponse {
        val template = requireOwnedTemplate(
            id = id,
            ssoSubject = jwtService.getSubject(jwt),
        )

        checkTemplateNotUsed(id)
        checkUniqueParameterNames(request.parameters)

        template.apply {
            title = request.title.trim()
            description = request.description?.trim()
            expectedResult = request.expectedResult?.trim()
        }

        taskParameterRepository.deleteAllByTemplateId(id)

        val parameters = saveParameters(
            template = template,
            requests = request.parameters,
        )

        return template.toResponse(parameters)
    }

    private fun requireOwnedTemplate(
        id: UUID,
        ssoSubject: String,
    ): TaskTemplate =
        taskTemplateRepository.findByIdAndCreatedBySsoSubject(
            id = id,
            ssoSubject = ssoSubject,
        ) ?: throw AccessDeniedException(
            "шаблон не найден или пользователь не является его автором",
        )


    private fun checkCreationPermission(user: User) {
        val allowed =
            user.role == UserRole.TEACHER ||
                    user.role == UserRole.ADMIN ||
                    projectRepository.existsByManagerId(requireNotNull(user.id))

        if (!allowed) {
            throw AccessDeniedException(
                "создавать шаблоны может преподаватель или управляющий проектом",
            )
        }
    }

    private fun checkUniqueParameterNames(
        parameters: List<UpsertTaskParameterRequest>,
    ) {
        val names = parameters.map { it.name.trim() }

        check(names.size == names.toSet().size) {
            "имена параметров внутри шаблона не должны повторяться"
        }
    }

    private fun checkTemplateNotUsed(templateId: UUID) {
        check(!taskRepository.existsByTemplateId(templateId)) {
            "нельзя изменить или удалить шаблон, который уже используется в заданиях"
        }
    }

    private fun saveParameters(
        template: TaskTemplate,
        requests: List<UpsertTaskParameterRequest>,
    ): List<TaskParameter> =
        taskParameterRepository.saveAllAndFlush(
            requests.map { request ->
                TaskParameter(
                    template = template,
                    name = request.name.trim(),
                    description = request.description?.trim(),
                    dataType = request.dataType,
                    defaultValue = request.defaultValue,
                    required = request.required,
                )
            },
        ).sortedBy { it.name }
}