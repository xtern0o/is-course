package org.example.backendv2.controller

import jakarta.validation.Valid
import org.example.backendv2.dto.project_milestone.request.CreateProjectMilestonesRequest
import org.example.backendv2.dto.project_milestone.request.ReorderProjectMilestonesRequest
import org.example.backendv2.dto.project_milestone.request.ReplaceProjectMilestonesRequest
import org.example.backendv2.dto.project_milestone.request.UpsertProjectMilestoneRequest
import org.example.backendv2.dto.project_milestone.response.ProjectMilestoneResponse
import org.example.backendv2.dto.project_milestone.response.ProjectProgressResponse
import org.example.backendv2.service.project.ProjectMilestonesService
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
@RequestMapping("/api/project-milestones")
class ProjectMilestoneController(
    private val milestoneService: ProjectMilestonesService,
) {
    /**
     * Создать этап проекта
     */
    @PostMapping("/project/{projectId}")
    @ResponseStatus(HttpStatus.CREATED)
    fun create(
        @PathVariable projectId: UUID,
        @Valid @RequestBody request: UpsertProjectMilestoneRequest,
        @AuthenticationPrincipal jwt: Jwt,
    ): ProjectMilestoneResponse =
        milestoneService.create(projectId, request, jwt)

    /**
     * Получить этап проекта
     */
    @GetMapping("/{id}")
    fun getById(
        @PathVariable id: UUID,
        @AuthenticationPrincipal jwt: Jwt,
    ): ProjectMilestoneResponse =
        milestoneService.getById(id, jwt)

    /**
     * Получить прогресс проекта в т.ч. проценты
     */
    @GetMapping("/project/{projectId}/progress")
    fun getProgress(
        @PathVariable projectId: UUID,
        @AuthenticationPrincipal jwt: Jwt,
    ): ProjectProgressResponse =
        milestoneService.getProgress(projectId, jwt)

    /**
     * Обновить этап проекта
     */
    @PutMapping("/{id}")
    fun update(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpsertProjectMilestoneRequest,
        @AuthenticationPrincipal jwt: Jwt,
    ): ProjectMilestoneResponse =
        milestoneService.update(id, request, jwt)

    /**
     * Изменить состояние этапа
     */
    @PatchMapping("/{id}/completion")
    fun setCompleted(
        @PathVariable id: UUID,
        @RequestParam completed: Boolean,
        @AuthenticationPrincipal jwt: Jwt,
    ): ProjectMilestoneResponse =
        milestoneService.setCompleted(id, completed, jwt)

    /**
     * Изменить порядок этапов
     */
    @PutMapping("/project/{projectId}/order")
    fun reorder(
        @PathVariable projectId: UUID,
        @Valid @RequestBody request: ReorderProjectMilestonesRequest,
        @AuthenticationPrincipal jwt: Jwt,
    ): List<ProjectMilestoneResponse> =
        milestoneService.reorder(projectId, request, jwt)

    /**
     * Удалить этап проекта
     */
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun delete(
        @PathVariable id: UUID,
        @AuthenticationPrincipal jwt: Jwt,
    ) {
        milestoneService.delete(id, jwt)
    }

    /**
     * Создать несколько этапов проекта
     */
    @PostMapping("/project/{projectId}/batch")
    @ResponseStatus(HttpStatus.CREATED)
    fun createAll(
        @PathVariable projectId: UUID,
        @Valid @RequestBody request: CreateProjectMilestonesRequest,
        @AuthenticationPrincipal jwt: Jwt,
    ): List<ProjectMilestoneResponse> =
        milestoneService.createAll(
            projectId = projectId,
            requests = request.milestones,
            jwt = jwt,
        )

    /**
     * Полностью заменить этапы черновика проекта
     */
    @PutMapping("/project/{projectId}")
    fun replaceAll(
        @PathVariable projectId: UUID,
        @Valid @RequestBody request: ReplaceProjectMilestonesRequest,
        @AuthenticationPrincipal jwt: Jwt,
    ): List<ProjectMilestoneResponse> =
        milestoneService.replaceAll(
            projectId = projectId,
            requests = request.milestones,
            jwt = jwt,
        )

}