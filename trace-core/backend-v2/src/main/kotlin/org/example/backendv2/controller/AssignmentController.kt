package org.example.backendv2.controller

import jakarta.validation.Valid
import org.example.backendv2.dto.assignment.request.UpsertAssignmentRequest
import org.example.backendv2.dto.assignment.response.AssignmentResponse
import org.example.backendv2.dto.assignment.response.AssignmentSummaryResponse
import org.example.backendv2.entity.enums.AssignmentStatus
import org.example.backendv2.service.assignment.AssignmentService
import org.springframework.http.HttpStatus
import org.springframework.data.domain.Pageable
import org.springframework.data.domain.Slice
import org.springframework.data.web.PageableDefault
import org.springframework.format.annotation.DateTimeFormat
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import java.time.Instant
import java.util.UUID

@RestController
@RequestMapping("/api/assignments")
class AssignmentController(
    private val assignmentService: AssignmentService,
) {
    /**
     * Назначить задание команде или обновить параметры
     */
    @PutMapping("/team/{teamId}/task/{taskId}")
    fun upsert(
        @PathVariable teamId: UUID,
        @PathVariable taskId: UUID,
        @Valid @RequestBody request: UpsertAssignmentRequest,
        @AuthenticationPrincipal jwt: Jwt,
    ): AssignmentResponse =
        assignmentService.upsert(
            teamId = teamId,
            taskId = taskId,
            request = request,
            jwt = jwt,
        )

    /**
     * Получить назначение
     */
    @GetMapping("/{id}")
    fun getById(
        @PathVariable id: UUID,
        @AuthenticationPrincipal jwt: Jwt,
    ): AssignmentResponse =
        assignmentService.getById(id, jwt)

    /**
     * Получить назначения команды
     */
    @GetMapping("/team/{teamId}")
    fun getByTeamId(
        @PathVariable teamId: UUID,
        @AuthenticationPrincipal jwt: Jwt,
        @PageableDefault(size = 20)
        pageable: Pageable,
    ): Slice<AssignmentResponse> =
        assignmentService.getByTeamId(teamId, pageable, jwt)

    /**
     * Получить назначения задания
     */
    @GetMapping("/task/{taskId}")
    fun getByTaskId(
        @PathVariable taskId: UUID,
        @AuthenticationPrincipal jwt: Jwt,
        @PageableDefault(size = 20)
        pageable: Pageable,
    ): Slice<AssignmentResponse> =
        assignmentService.getByTaskId(taskId, pageable, jwt)

    /**
     * Отозвать назначение до первой сдачи
     */
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun revoke(
        @PathVariable id: UUID,
        @AuthenticationPrincipal jwt: Jwt,
    ) {
        assignmentService.revoke(id, jwt)
    }

    /**
     * Получить задания текущего пользователя
     */
    @GetMapping("/me")
    fun getCurrentUserAssignments(
        @RequestParam(required = false)
        statuses: Set<AssignmentStatus>?,

        @RequestParam(required = false)
        projectId: UUID?,

        @RequestParam(required = false)
        @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME)
        deadlineBefore: Instant?,

        @PageableDefault(size = 20)
        pageable: Pageable,

        @AuthenticationPrincipal jwt: Jwt,
    ): Slice<AssignmentSummaryResponse> =
        assignmentService.getCurrentUserAssignments(
            statuses = statuses,
            projectId = projectId,
            deadlineBefore = deadlineBefore,
            pageable = pageable,
            jwt = jwt,
        )
}
