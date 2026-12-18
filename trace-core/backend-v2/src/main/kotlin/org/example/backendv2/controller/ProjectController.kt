package org.example.backendv2.controller

import jakarta.validation.Valid
import org.example.backendv2.dto.project.request.CreateProjectRequest
import org.example.backendv2.dto.project.request.UpdateProjectRequest
import org.example.backendv2.dto.project.response.ProjectResponse
import org.example.backendv2.dto.project.response.ProjectSummaryResponse
import org.example.backendv2.entity.enums.ProjectType
import org.example.backendv2.service.project.ProjectService
import org.springframework.data.domain.Pageable
import org.springframework.data.domain.Slice
import org.springframework.data.domain.Sort
import org.springframework.data.web.PageableDefault
import org.springframework.http.HttpStatus
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PatchMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import java.util.UUID

@RestController
@RequestMapping("/api/projects")
class ProjectController(
    private val projectService: ProjectService,
) {
    /**
     * Создать проект
     */
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    fun create(
        @Valid @RequestBody request: CreateProjectRequest,
        @AuthenticationPrincipal jwt: Jwt,
    ): ProjectResponse =
        projectService.create(jwt, request)

    /**
     * Получить доступные проекты
     */
    @GetMapping
    fun getAvailable(
        @RequestParam(required = false) query: String?,
        @RequestParam(required = false) type: ProjectType?,
        @PageableDefault(
            size = 20,
            sort = ["createdAt"],
            direction = Sort.Direction.DESC,
        ) pageable: Pageable,
    ): Slice<ProjectSummaryResponse> =
        projectService.getAvailable(
            query = query,
            type = type,
            pageable = pageable,
        )

    /**
     * Получить проекты текущего управляющего
     */
    @GetMapping("/me/managed")
    fun getManaged(
        @AuthenticationPrincipal jwt: Jwt,
        @PageableDefault(size = 20)
        pageable: Pageable,
    ): Slice<ProjectSummaryResponse> =
        projectService.getManagedByCurrentUser(jwt, pageable)

    /**
     * Получить проекты, в которых участвует текущий пользователь
     */
    @GetMapping("/me/participating")
    fun getParticipating(
        @AuthenticationPrincipal jwt: Jwt,
        @PageableDefault(size = 20)
        pageable: Pageable,
    ): Slice<ProjectSummaryResponse> =
        projectService.getParticipatingByCurrentUser(jwt, pageable)

    /**
     * Получить проект
     */
    @GetMapping("/{id}")
    fun getById(
        @PathVariable id: UUID,
        @AuthenticationPrincipal jwt: Jwt,
    ): ProjectResponse =
        projectService.getById(id, jwt)

    /**
     * Обновить проект
     */
    @PutMapping("/{id}")
    fun update(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateProjectRequest,
        @AuthenticationPrincipal jwt: Jwt,
    ): ProjectResponse =
        projectService.update(id, jwt, request)

    /**
     * Активировать проект
     */
    @PatchMapping("/{id}/activate")
    fun activate(
        @PathVariable id: UUID,
        @AuthenticationPrincipal jwt: Jwt,
    ): ProjectResponse =
        projectService.activate(id, jwt)

    /**
     * Завершить проект
     */
    @PatchMapping("/{id}/complete")
    fun complete(
        @PathVariable id: UUID,
        @AuthenticationPrincipal jwt: Jwt,
    ): ProjectResponse =
        projectService.complete(id, jwt)

    /**
     * Заархивировать проект
     */
    @PatchMapping("/{id}/archive")
    fun archive(
        @PathVariable id: UUID,
        @AuthenticationPrincipal jwt: Jwt,
    ): ProjectResponse =
        projectService.archive(id, jwt)

    /**
     * Удалить архивированный проект
     */
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun delete(
        @PathVariable id: UUID,
        @AuthenticationPrincipal jwt: Jwt,
    ) {
        projectService.delete(id, jwt)
    }
}
