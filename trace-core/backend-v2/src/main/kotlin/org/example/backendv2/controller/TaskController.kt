package org.example.backendv2.controller

import jakarta.validation.Valid
import org.example.backendv2.dto.task.request.CreateTaskRequest
import org.example.backendv2.dto.task.request.UpdateTaskRequest
import org.example.backendv2.dto.task.response.TaskResponse
import org.example.backendv2.dto.task.response.TaskSummaryResponse
import org.example.backendv2.service.task.TaskService
import org.springframework.data.domain.Pageable
import org.springframework.data.domain.Slice
import org.springframework.data.web.PageableDefault
import org.springframework.http.HttpStatus
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import java.util.UUID

@RestController
@RequestMapping("/api/tasks")
class TaskController(
    private val taskService: TaskService,
) {
    /**
     * Создать задание
     */
    @PostMapping("/project/{projectId}")
    @ResponseStatus(HttpStatus.CREATED)
    fun create(
        @PathVariable projectId: UUID,
        @Valid @RequestBody request: CreateTaskRequest,
        @AuthenticationPrincipal jwt: Jwt,
    ): TaskResponse =
        taskService.create(projectId, jwt, request)

    /**
     * Получить задание
     */
    @GetMapping("/{id}")
    fun getById(
        @PathVariable id: UUID,
        @AuthenticationPrincipal jwt: Jwt,
    ): TaskResponse =
        taskService.getById(id, jwt)

    /**
     * Получить задания проекта
     */
    @GetMapping("/project/{projectId}")
    fun getByProjectId(
        @PathVariable projectId: UUID,
        @AuthenticationPrincipal jwt: Jwt,
        @PageableDefault(size = 20)
        pageable: Pageable,
    ): Slice<TaskSummaryResponse> =
        taskService.getByProjectId(projectId, jwt, pageable)

    /**
     * Обновить задание
     */
    @PutMapping("/{id}")
    fun update(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateTaskRequest,
        @AuthenticationPrincipal jwt: Jwt,
    ): TaskResponse =
        taskService.update(id, jwt, request)

    /**
     * Удалить неназначенное задание
     */
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun delete(
        @PathVariable id: UUID,
        @AuthenticationPrincipal jwt: Jwt,
    ) {
        taskService.delete(id, jwt)
    }
}
