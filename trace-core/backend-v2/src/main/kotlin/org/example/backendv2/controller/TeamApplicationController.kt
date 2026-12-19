package org.example.backendv2.controller

import jakarta.validation.Valid
import org.example.backendv2.dto.team_application.request.CreateTeamApplicationRequest
import org.example.backendv2.dto.team_application.request.RejectTeamApplicationRequest
import org.example.backendv2.dto.team_application.response.TeamApplicationResponse
import org.example.backendv2.entity.enums.ApplicationStatus
import org.example.backendv2.service.team.TeamApplicationService
import org.springframework.data.domain.Pageable
import org.springframework.data.domain.Slice
import org.springframework.data.web.PageableDefault
import org.springframework.http.HttpStatus
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PatchMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import java.util.UUID

@RestController
@RequestMapping("/api/team-applications")
class TeamApplicationController(
    private val applicationService: TeamApplicationService,
) {
    /**
     * Подать заявку в команду
     */
    @PostMapping("/team/{teamId}")
    @ResponseStatus(HttpStatus.CREATED)
    fun create(
        @PathVariable teamId: UUID,
        @Valid @RequestBody request: CreateTeamApplicationRequest,
        @AuthenticationPrincipal jwt: Jwt,
    ): TeamApplicationResponse =
        applicationService.create(teamId, jwt, request)

    /**
     * Получить заявки текущего пользователя
     */
    @GetMapping("/me")
    fun getCurrentUserApplications(
        @AuthenticationPrincipal jwt: Jwt,
        @PageableDefault(size = 20)
        pageable: Pageable,
    ): Slice<TeamApplicationResponse> =
        applicationService.getCurrentUserApplications(jwt, pageable)

    /**
     * Получить заявки проекта
     */
    @GetMapping("/project/{projectId}")
    fun getByProjectId(
        @PathVariable projectId: UUID,
        @RequestParam(required = false)
        status: ApplicationStatus?,

        @AuthenticationPrincipal jwt: Jwt,
        @PageableDefault(size = 20)
        pageable: Pageable,
    ): Slice<TeamApplicationResponse> =
        applicationService.getByProjectId(
            projectId = projectId,
            status = status,
            jwt = jwt,
            pageable = pageable,
        )

    /**
     * Получить заявки команды
     */
    @GetMapping("/team/{teamId}")
    fun getByTeamId(
        @PathVariable teamId: UUID,
        @RequestParam(required = false)
        status: ApplicationStatus?,

        @AuthenticationPrincipal jwt: Jwt,
        @PageableDefault(size = 20)
        pageable: Pageable,
    ): Slice<TeamApplicationResponse> =
        applicationService.getByTeamId(
            teamId = teamId,
            status = status,
            jwt = jwt,
            pageable = pageable,
        )

    /**
     * Отозвать заявку
     */
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun withdraw(
        @PathVariable id: UUID,
        @AuthenticationPrincipal jwt: Jwt,
    ) {
        applicationService.withdraw(id, jwt)
    }

    /**
     * Принять заявку
     */
    @PatchMapping("/{id}/accept")
    fun accept(
        @PathVariable id: UUID,
        @AuthenticationPrincipal jwt: Jwt,
    ): TeamApplicationResponse =
        applicationService.accept(id, jwt)

    /**
     * Отклонить заявку
     */
    @PatchMapping("/{id}/reject")
    fun reject(
        @PathVariable id: UUID,
        @Valid @RequestBody request: RejectTeamApplicationRequest,
        @AuthenticationPrincipal jwt: Jwt,
    ): TeamApplicationResponse =
        applicationService.reject(id, jwt, request)
}