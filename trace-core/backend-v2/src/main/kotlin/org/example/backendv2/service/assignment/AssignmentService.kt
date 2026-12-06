package org.example.backendv2.service.assignment

import org.example.backendv2.dto.assignment.request.UpsertAssignmentRequest
import org.example.backendv2.dto.assignment.response.AssignmentResponse
import org.example.backendv2.dto.assignment.response.AssignmentSummaryResponse
import org.example.backendv2.entity.Assignment
import org.example.backendv2.entity.AssignmentParameterValue
import org.example.backendv2.entity.TaskParameter
import org.example.backendv2.entity.enums.AssignmentStatus
import org.example.backendv2.entity.toResponse
import org.example.backendv2.repository.AssignmentParameterValueRepository
import org.example.backendv2.repository.AssignmentRepository
import org.example.backendv2.repository.SubmissionAttemptRepository
import org.example.backendv2.repository.TaskParameterRepository
import org.example.backendv2.repository.TeamMemberRepository
import org.example.backendv2.repository.projection.toResponse
import org.example.backendv2.service.jwt.JwtService
import org.example.backendv2.service.project.ProjectService
import org.example.backendv2.service.realtime.RealtimeEventPublisher
import org.example.backendv2.service.realtime.RealtimeEventType
import org.example.backendv2.service.realtime.RealtimeScope
import org.example.backendv2.service.task.TaskService
import org.example.backendv2.service.team.TeamService
import org.springframework.data.domain.PageRequest
import org.springframework.data.domain.Pageable
import org.springframework.data.domain.Slice
import org.springframework.data.domain.Sort
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.time.Instant
import java.util.UUID

@Service
class AssignmentService(
    private val assignmentRepository: AssignmentRepository,
    private val submissionAttemptRepository: SubmissionAttemptRepository,
    private val assignmentParameterValueRepository: AssignmentParameterValueRepository,
    private val taskParameterRepository: TaskParameterRepository,
    private val teamMemberRepository: TeamMemberRepository,
    private val taskService: TaskService,
    private val teamService: TeamService,
    private val projectService: ProjectService,
    private val jwtService: JwtService,
    private val realtimeEventPublisher: RealtimeEventPublisher,
) {

    @PreAuthorize("isAuthenticated()")
    @Transactional
    fun upsert(
        teamId: UUID,
        taskId: UUID,
        request: UpsertAssignmentRequest,
        jwt: Jwt,
    ): AssignmentResponse {
        val ssoSubject = jwtService.getSubject(jwt)

        val team = teamService.requireManagedTeam(
            id = teamId,
            ssoSubject = ssoSubject,
        )

        val task = taskService.requireById(taskId)

        projectService.checkEditable(team.project)

        check(team.project.id == task.project.id) {
            "команда и задание должны принадлежать одному проекту"
        }

        val assignment = assignmentRepository.findByTeamIdAndTaskId(
            teamId = teamId,
            taskId = taskId,
        )?.also {
            check(it.status == AssignmentStatus.ASSIGNED) {
                "нельзя изменить параметры после первой сдачи задания"
            }
        }
        ?: assignmentRepository.saveAndFlush(
            Assignment(
                team = team,
                task = task,
            ),
        )

        val parameters = taskParameterRepository
            .findAllByTemplateIdOrderByNameAsc(
                requireNotNull(task.template.id)
            )

        val values = resolveParameterValues(
            assignment = assignment,
            parameters = parameters,
            request = request,
        )

        val assignmentId = requireNotNull(assignment.id)
        assignmentParameterValueRepository.deleteAllByAssignmentId(assignmentId)

        val savedValues = assignmentParameterValueRepository.saveAllAndFlush(values)

        publishAssignmentChanged(assignment)
        return assignment.toResponse(savedValues)
    }

    @PreAuthorize("isAuthenticated()")
    @Transactional(readOnly = true)
    fun getById(
        id: UUID,
        jwt: Jwt,
    ): AssignmentResponse {
        val assignment = requireById(id)

        teamService.checkMemberOrManagerAccess(
            team = assignment.team,
            ssoSubject = jwtService.getSubject(jwt),
        )

        val values = assignmentParameterValueRepository
            .findAllByAssignmentIdOrderByParameterNameAsc(id)

        return assignment.toResponse(values)
    }

    @PreAuthorize("isAuthenticated()")
    @Transactional(readOnly = true)
    fun getByTeamId(
        teamId: UUID,
        pageable: Pageable,
        jwt: Jwt,
    ): Slice<AssignmentResponse> {
        teamService.checkMemberOrManagerAccess(
            team = teamService.requireById(teamId),
            ssoSubject = jwtService.getSubject(jwt),
        )

        val assignments = assignmentRepository
            .findAllByTeamIdOrderByAssignedAtDesc(
                teamId = teamId,
                pageable = pageable,
            )

        return attachParameterValues(assignments)
    }

    @PreAuthorize("isAuthenticated()")
    @Transactional(readOnly = true)
    fun getByTaskId(
        taskId: UUID,
        pageable: Pageable,
        jwt: Jwt,
    ): Slice<AssignmentResponse> {
        val task = taskService.requireById(taskId)

        projectService.checkManaged(
            project = task.project,
            ssoSubject = jwtService.getSubject(jwt),
        )

        val assignments = assignmentRepository
            .findAllByTaskIdOrderByAssignedAtDesc(
                taskId = taskId,
                pageable = pageable,
            )

        return attachParameterValues(assignments)
    }

    /**
     * Отозвать назначение до первой сдачи
     */
    @PreAuthorize("isAuthenticated()")
    @Transactional
    fun revoke(
        id: UUID,
        jwt: Jwt,
    ) {
        val assignment = assignmentRepository.findOneById(id)
            ?: throw NoSuchElementException(
                "назначение с id=$id не найдено",
            )

        projectService.checkManaged(
            project = assignment.team.project,
            ssoSubject = jwtService.getSubject(jwt),
        )
        projectService.checkEditable(assignment.team.project)

        check(assignment.status == AssignmentStatus.ASSIGNED) {
            "нельзя отозвать назначение после первой сдачи"
        }
        check(!submissionAttemptRepository.existsByAssignmentId(id)) {
            "нельзя отозвать назначение с историей попыток"
        }

        assignmentRepository.delete(assignment)
        publishAssignmentChanged(assignment)
    }

    @Transactional(readOnly = true)
    fun requireById(id: UUID): Assignment =
        assignmentRepository.findById(id)
            .orElseThrow {
                NoSuchElementException(
                    "назначение с id=$id не найдено",
                )
            }

    @PreAuthorize("isAuthenticated()")
    @Transactional(readOnly = true)
    fun getCurrentUserAssignments(
        statuses: Set<AssignmentStatus>?,
        projectId: UUID?,
        deadlineBefore: Instant?,
        pageable: Pageable,
        jwt: Jwt,
    ): Slice<AssignmentSummaryResponse> {
        val effectiveStatuses = statuses
            ?.takeIf { it.isNotEmpty() }
            ?: AssignmentStatus.entries.toSet()

        return assignmentRepository
            .findCurrentUserAssignments(
                ssoSubject = jwtService.getSubject(jwt),
                statuses = effectiveStatuses,
                projectId = projectId,
                projectFilterDisabled = projectId == null,
                deadlineBefore = deadlineBefore,
                deadlineFilterDisabled = deadlineBefore == null,
                pageable = normalizeCurrentUserPageable(pageable),
            )
            .map { it.toResponse() }
    }

    private fun resolveParameterValues(
        assignment: Assignment,
        parameters: List<TaskParameter>,
        request: UpsertAssignmentRequest,
    ): List<AssignmentParameterValue> {
        val requestedParameterIds = request.parameterValues
            .map { it.parameterId }

        check(
            requestedParameterIds.size ==
                    requestedParameterIds.toSet().size,
        ) {
            "значение параметра не должно передаваться несколько раз"
        }

        val parametersById = parameters.associateBy {
            requireNotNull(it.id)
        }

        check(requestedParameterIds.all(parametersById::containsKey)) {
            "передан параметр, не принадлежащий шаблону задания"
        }

        val requestedValues = request.parameterValues.associateBy { it.parameterId }

        return parameters.mapNotNull { parameter ->
            val parameterId = requireNotNull(parameter.id)

            val value = requestedValues[parameterId]
                ?.value
                ?.trim()
                ?: parameter.defaultValue
                    ?.trim()
                    ?.takeIf { it.isNotEmpty() }

            if (parameter.required) {
                check(value != null) {
                    "не указано значение обязательного параметра '${parameter.name}'"
                }
            }

            value?.let {
                AssignmentParameterValue(
                    assignment = assignment,
                    parameter = parameter,
                    value = it,
                )
            }
        }
    }

    private fun publishAssignmentChanged(assignment: Assignment) {
        val assignmentId = requireNotNull(assignment.id)
        val teamId = requireNotNull(assignment.team.id)
        val projectId = requireNotNull(assignment.team.project.id)
        val recipientIds = buildSet {
            add(requireNotNull(assignment.team.project.manager.id))
            addAll(teamMemberRepository.findUserIdsByTeamId(teamId))
        }

        realtimeEventPublisher.publish(
            type = RealtimeEventType.ASSIGNMENT_CHANGED,
            scope = RealtimeScope.PROJECT,
            scopeId = projectId,
            aggregateId = teamId,
            entityId = assignmentId,
        )
        realtimeEventPublisher.publish(
            type = RealtimeEventType.ASSIGNMENT_CHANGED,
            scope = RealtimeScope.ASSIGNMENT,
            scopeId = assignmentId,
            aggregateId = assignmentId,
            entityId = assignmentId,
        )
        realtimeEventPublisher.publishToUsers(
            type = RealtimeEventType.ASSIGNMENT_CHANGED,
            userIds = recipientIds,
            aggregateId = teamId,
            entityId = assignmentId,
        )
    }

    /**
     * Защите сортировки от слишком большой страницы и разрешает сортирвоку только по известным полям
     * Также задает сортировку по-умолчанию
     */
    private fun normalizeCurrentUserPageable(
        pageable: Pageable,
    ): Pageable {
        require(pageable.pageSize <= 100) {
            "размер страницы не может превышать 100 элементов"
        }

        val sort = if (pageable.sort.isUnsorted) {
            Sort.by(
                Sort.Order.asc("task.deadlineAt"),
                Sort.Order.desc("assignedAt"),
            )
        } else {
            Sort.by(
                pageable.sort.toList().map { order ->
                    val property = when (order.property) {
                        "deadlineAt" -> "task.deadlineAt"

                        "assignedAt",
                        "completedAt",
                        "status",
                            -> order.property

                        else -> throw IllegalArgumentException(
                            "сортировка по полю '${order.property}' не поддерживается",
                        )
                    }

                    order.withProperty(property)
                },
            )
        }

        return PageRequest.of(
            pageable.pageNumber,
            pageable.pageSize,
            sort,
        )
    }

    private fun attachParameterValues(
        assignments: Slice<Assignment>,
    ): Slice<AssignmentResponse> {
        val assignmentIds = assignments.content.map {
            requireNotNull(it.id)
        }

        val valuesByAssignmentId = if (assignmentIds.isEmpty()) {
            emptyMap()
        } else {
            assignmentParameterValueRepository
                .findAllByAssignmentIdInOrderByParameterNameAsc(
                    assignmentIds,
                )
                .groupBy {
                    requireNotNull(it.assignment.id)
                }
        }

        return assignments.map { assignment ->
            assignment.toResponse(
                valuesByAssignmentId[requireNotNull(assignment.id)].orEmpty(),
            )
        }
    }


}
