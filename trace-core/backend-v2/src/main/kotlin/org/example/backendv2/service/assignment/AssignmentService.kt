package org.example.backendv2.service.assignment

import org.example.backendv2.dto.assignment.request.UpsertAssignmentRequest
import org.example.backendv2.dto.assignment.response.AssignmentCompletionResponse
import org.example.backendv2.dto.assignment.response.AssignmentResponse
import org.example.backendv2.dto.assignment.response.AssignmentSummaryResponse
import org.example.backendv2.entity.Assignment
import org.example.backendv2.entity.AssignmentParameterValue
import org.example.backendv2.entity.TaskParameter
import org.example.backendv2.entity.enums.AssignmentStatus
import org.example.backendv2.entity.enums.TaskExecutionMode
import org.example.backendv2.entity.toResponse
import org.example.backendv2.repository.AssignmentParameterValueRepository
import org.example.backendv2.repository.AssignmentProgressRepository
import org.example.backendv2.repository.AssignmentRepository
import org.example.backendv2.repository.SubmissionAttemptRepository
import org.example.backendv2.repository.TaskParameterRepository
import org.example.backendv2.repository.TeamMemberRepository
import org.example.backendv2.repository.projection.AssignmentCompletionProjection
import org.example.backendv2.repository.projection.toResponse
import org.example.backendv2.service.access.AccessPolicy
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
    private val assignmentProgressRepository: AssignmentProgressRepository,
    private val submissionAttemptRepository: SubmissionAttemptRepository,
    private val assignmentParameterValueRepository: AssignmentParameterValueRepository,
    private val taskParameterRepository: TaskParameterRepository,
    private val teamMemberRepository: TeamMemberRepository,
    private val taskService: TaskService,
    private val teamService: TeamService,
    private val projectService: ProjectService,
    private val jwtService: JwtService,
    private val accessPolicy: AccessPolicy,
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

        val team = teamService.requireById(teamId)

        accessPolicy.checkOwner(
            ownerSsoSubject = team.project.manager.ssoSubject,
            jwt = jwt,
            message = "назначать задания может только управляющий проектом",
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
            check(!submissionAttemptRepository.existsByAssignmentId(requireNotNull(it.id))) {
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
        val view = resolveAssignmentViews(
            assignments = listOf(assignment),
            ssoSubject = ssoSubject,
            aggregateIndividual = true,
        ).getValue(assignmentId)

        publishAssignmentChanged(assignment)
        return assignment.toResponse(
            parameterValues = savedValues,
            effectiveStatus = view.status,
            effectiveCompletedAt = view.completedAt,
            completion = view.completion,
        )
    }

    @PreAuthorize("isAuthenticated()")
    @Transactional(readOnly = true)
    fun getById(
        id: UUID,
        jwt: Jwt,
    ): AssignmentResponse {
        val assignment = requireById(id)
        val ssoSubject = jwtService.getSubject(jwt)

        teamService.checkMemberManagerOrAdminAccess(
            team = assignment.team,
            jwt = jwt,
        )

        val values = assignmentParameterValueRepository
            .findAllByAssignmentIdOrderByParameterNameAsc(id)

        val view = resolveAssignmentViews(
            assignments = listOf(assignment),
            ssoSubject = ssoSubject,
            aggregateIndividual = accessPolicy.canActFor(
                assignment.team.project.manager.ssoSubject,
                jwt,
            ),
        ).getValue(id)

        return assignment.toResponse(
            parameterValues = values,
            effectiveStatus = view.status,
            effectiveCompletedAt = view.completedAt,
            completion = view.completion,
            instructions = assignment.task.instructions,
        )
    }

    @PreAuthorize("isAuthenticated()")
    @Transactional(readOnly = true)
    fun getByTeamId(
        teamId: UUID,
        pageable: Pageable,
        jwt: Jwt,
    ): Slice<AssignmentResponse> {
        val ssoSubject = jwtService.getSubject(jwt)
        val team = teamService.requireById(teamId)

        teamService.checkMemberManagerOrAdminAccess(team, jwt)

        val assignments = assignmentRepository
            .findAllByTeamIdOrderByAssignedAtDesc(
                teamId = teamId,
                pageable = pageable,
            )

        return attachParameterValues(
            assignments = assignments,
            ssoSubject = ssoSubject,
            aggregateIndividual = accessPolicy.canActFor(
                team.project.manager.ssoSubject,
                jwt,
            ),
        )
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
            jwt = jwt,
        )

        val assignments = assignmentRepository
            .findAllByTaskIdOrderByAssignedAtDesc(
                taskId = taskId,
                pageable = pageable,
            )

        return attachParameterValues(
            assignments = assignments,
            ssoSubject = jwtService.getSubject(jwt),
            aggregateIndividual = true,
        )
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
            jwt = jwt,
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

        return assignmentRepository.findCurrentUserAssignments(
            ssoSubject = jwtService.getSubject(jwt),
            statuses = effectiveStatuses,
            individualMode = TaskExecutionMode.INDIVIDUAL,
            assignedStatus = AssignmentStatus.ASSIGNED,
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
     * Ограничивает размер страницы и разрешает сортировку только по известным полям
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
        ssoSubject: String,
        aggregateIndividual: Boolean,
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

        val views = resolveAssignmentViews(
            assignments = assignments.content,
            ssoSubject = ssoSubject,
            aggregateIndividual = aggregateIndividual,
        )

        return assignments.map { assignment ->
            val assignmentId = requireNotNull(assignment.id)
            val view = views.getValue(assignmentId)

            assignment.toResponse(
                parameterValues = valuesByAssignmentId[assignmentId].orEmpty(),
                effectiveStatus = view.status,
                effectiveCompletedAt = view.completedAt,
                completion = view.completion,
            )
        }
    }

    private fun resolveAssignmentViews(
        assignments: List<Assignment>,
        ssoSubject: String,
        aggregateIndividual: Boolean,
    ): Map<UUID, AssignmentView> {
        val individualAssignments = assignments.filter {
            it.task.executionMode == TaskExecutionMode.INDIVIDUAL
        }
        val individualIds = individualAssignments.map { requireNotNull(it.id) }

        val personalProgress = if (aggregateIndividual || individualIds.isEmpty()) {
            emptyMap()
        } else {
            assignmentProgressRepository
                .findAllByAssignmentIdInAndUserSsoSubject(individualIds, ssoSubject)
                .associateBy { requireNotNull(it.assignment.id) }
        }

        val completion = if (individualIds.isEmpty()) {
            emptyMap()
        } else {
            assignmentProgressRepository
                .findCompletionByAssignmentIdIn(individualIds)
                .associateBy(AssignmentCompletionProjection::assignmentId)
        }

        return assignments.associate { assignment ->
            val assignmentId = requireNotNull(assignment.id)

            if (assignment.task.executionMode == TaskExecutionMode.TEAM) {
                assignmentId to AssignmentView(
                    status = assignment.status,
                    completedAt = assignment.completedAt,
                    completion = null,
                )
            } else {
                val aggregate = completion[assignmentId]
                val progress = personalProgress[assignmentId]
                val status = if (aggregateIndividual) {
                    aggregate.toAggregateStatus()
                } else {
                    progress?.status ?: AssignmentStatus.ASSIGNED
                }

                assignmentId to AssignmentView(
                    status = status,
                    completedAt = if (aggregateIndividual) {
                        aggregate
                            ?.takeIf { it.totalMembers > 0 && it.completedMembers == it.totalMembers }
                            ?.lastCompletedAt
                    } else {
                        progress?.completedAt
                    },
                    completion = AssignmentCompletionResponse(
                        completed = aggregate?.completedMembers?.toInt() ?: 0,
                        total = aggregate?.totalMembers?.toInt() ?: 0,
                    ),
                )
            }
        }
    }

    private fun AssignmentCompletionProjection?.toAggregateStatus(): AssignmentStatus =
        when {
            this == null || totalMembers == 0L -> AssignmentStatus.ASSIGNED
            completedMembers == totalMembers -> AssignmentStatus.COMPLETED
            revisionRequiredMembers > 0 -> AssignmentStatus.REVISION_REQUIRED
            submittedMembers > 0 || completedMembers > 0 -> AssignmentStatus.SUBMITTED
            else -> AssignmentStatus.ASSIGNED
        }

    private data class AssignmentView(
        val status: AssignmentStatus,
        val completedAt: Instant?,
        val completion: AssignmentCompletionResponse?,
    )
}
