package org.example.backendv2.controller

import jakarta.validation.Valid
import org.example.backendv2.dto.task_template.request.UpsertTaskTemplateRequest
import org.example.backendv2.dto.task_template.response.TaskTemplateResponse
import org.example.backendv2.dto.task_template.response.TaskTemplateSummaryResponse
import org.example.backendv2.service.task.TaskTemplateService
import org.springframework.data.domain.Pageable
import org.springframework.data.domain.Slice
import org.springframework.data.web.PageableDefault
import org.springframework.http.HttpStatus
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import java.util.UUID

@RestController
@RequestMapping("/api/task-templates")
class TaskTemplateController(
    private val templateService: TaskTemplateService,
) {
    /**
     * Создать шаблон задания
     */
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    fun create(
        @Valid @RequestBody request: UpsertTaskTemplateRequest,
        @AuthenticationPrincipal jwt: Jwt,
    ): TaskTemplateResponse =
        templateService.create(jwt, request)

    /**
     * Получить доступные шаблоны
     */
    @GetMapping
    fun getAvailable(
        @PageableDefault(size = 20)
        pageable: Pageable,
    ): Slice<TaskTemplateSummaryResponse> =
        templateService.getAvailable(pageable)

    /**
     * Получить шаблоны текущего пользователя
     */
    @GetMapping("/me")
    fun getCreatedByCurrentUser(
        @AuthenticationPrincipal jwt: Jwt,
        @PageableDefault(size = 20)
        pageable: Pageable,
    ): Slice<TaskTemplateSummaryResponse> =
        templateService.getCreatedByCurrentUser(jwt, pageable)

    /**
     * Получить шаблон задания
     */
    @GetMapping("/{id}")
    fun getById(
        @PathVariable id: UUID,
    ): TaskTemplateResponse =
        templateService.getById(id)

    /**
     * Обновить шаблон задания
     */
    @PutMapping("/{id}")
    fun update(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpsertTaskTemplateRequest,
        @AuthenticationPrincipal jwt: Jwt,
    ): TaskTemplateResponse =
        templateService.update(id, jwt, request)

    /**
     * Удалить неиспользуемый шаблон задания
     */
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun delete(
        @PathVariable id: UUID,
        @AuthenticationPrincipal jwt: Jwt,
    ) {
        templateService.delete(id, jwt)
    }
}
