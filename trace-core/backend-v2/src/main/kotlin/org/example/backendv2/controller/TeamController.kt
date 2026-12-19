package org.example.backendv2.controller

import jakarta.validation.Valid
import org.example.backendv2.dto.team.request.KickTeamMemberRequest
import org.example.backendv2.dto.team.request.UpsertTeamRequest
import org.example.backendv2.dto.team.response.TeamMemberResponse
import org.example.backendv2.dto.team.response.TeamResponse
import org.example.backendv2.dto.team.response.TeamSummaryResponse
import org.example.backendv2.dto.user.response.UserSummaryResponse
import org.example.backendv2.entity.enums.TeamMemberRole
import org.example.backendv2.service.team.TeamService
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
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import java.util.UUID

@RestController
@RequestMapping("/api/teams")
class TeamController(
    private val teamService: TeamService,
) {
    /**
     * Создать команду
     */
    @PostMapping("/project/{projectId}")
    @ResponseStatus(HttpStatus.CREATED)
    fun create(
        @PathVariable projectId: UUID,
        @Valid @RequestBody request: UpsertTeamRequest,
        @AuthenticationPrincipal jwt: Jwt,
    ): TeamResponse = teamService.create(projectId, jwt, request)

    /**
     * Получить команду
     */
    @GetMapping("/{id}")
    fun getById(
        @PathVariable id: UUID,
        @AuthenticationPrincipal jwt: Jwt,
    ): TeamResponse = teamService.getById(id, jwt)

    /**
     * Получить команды проекта
     */
    @GetMapping("/project/{projectId}")
    fun getByProjectId(
        @PathVariable projectId: UUID,
        @AuthenticationPrincipal jwt: Jwt,
        @PageableDefault(size = 20)
        pageable: Pageable,
    ): Slice<TeamSummaryResponse> =
        teamService.getByProjectId(projectId, jwt, pageable)

    /**
     * Получить команды текущего пользователя
     */
    @GetMapping("/me")
    fun getCurrentUserTeams(
        @AuthenticationPrincipal jwt: Jwt,
        @PageableDefault(size = 20)
        pageable: Pageable,
    ): Slice<TeamSummaryResponse> = teamService.getCurrentUserTeams(jwt, pageable)

    /**
     * Получить команды проектов текущего пользователя
     */
    @GetMapping("/me/managed")
    fun getManagedTeams(
        @AuthenticationPrincipal jwt: Jwt,
        @PageableDefault(size = 20)
        pageable: Pageable,
    ): Slice<TeamSummaryResponse> = teamService.getManagedTeams(jwt, pageable)

    /**
     * Получить участников команды
     */
    @GetMapping("/{teamId}/members")
    fun getMembers(
        @PathVariable teamId: UUID,
        @AuthenticationPrincipal jwt: Jwt,
    ): List<TeamMemberResponse> = teamService.getMembers(teamId, jwt)

    /**
     * Обновить команду
     */
    @PutMapping("/{id}")
    fun update(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpsertTeamRequest,
        @AuthenticationPrincipal jwt: Jwt,
    ): TeamResponse = teamService.update(id, jwt, request)

    /**
     * Удалить команду без назначенных заданий
     */
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun delete(
        @PathVariable id: UUID,
        @AuthenticationPrincipal jwt: Jwt,
    ) {
        teamService.delete(id, jwt)
    }

    /**
     * Изменить состояние набора
     */
    @PatchMapping("/{id}/recruitment")
    fun setRecruitmentOpen(
        @PathVariable id: UUID,
        @RequestParam open: Boolean,
        @AuthenticationPrincipal jwt: Jwt,
    ): TeamResponse = teamService.setRecruitmentOpen(id, jwt, open)

    /**
     * Добавить участника
     */
    @PostMapping("/{teamId}/members/{userId}")
    @ResponseStatus(HttpStatus.CREATED)
    fun addMember(
        @PathVariable teamId: UUID,
        @PathVariable userId: UUID,
        @AuthenticationPrincipal jwt: Jwt,
    ): UserSummaryResponse = teamService.addMember(teamId, userId, jwt)

    /**
     * Исключить участника
     */
    @PostMapping("/{teamId}/members/{userId}/kick")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun kickMember(
        @PathVariable teamId: UUID,
        @PathVariable userId: UUID,
        @Valid @RequestBody request: KickTeamMemberRequest,
        @AuthenticationPrincipal jwt: Jwt,
    ) {
        teamService.kickMember(teamId, userId, request, jwt)
    }

    /**
     * Выйти из команды
     */
    @DeleteMapping("/{teamId}/members/me")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    fun leaveTeam(
        @PathVariable teamId: UUID,
        @AuthenticationPrincipal jwt: Jwt,
    ) {
        teamService.leaveTeam(teamId, jwt)
    }

    /**
     * Изменить роль участника команды
     */
    @PatchMapping("/{teamId}/members/{userId}/role")
    fun setMemberRole(
        @PathVariable teamId: UUID,
        @PathVariable userId: UUID,
        @RequestParam role: TeamMemberRole,
        @AuthenticationPrincipal jwt: Jwt,
    ): TeamMemberResponse = teamService.setMemberRole(
        teamId = teamId,
        userId = userId,
        membershipRole = role,
        jwt = jwt,
    )

    /**
     * Переместить участника
     */
    @PatchMapping("/{sourceTeamId}/members/{userId}/move/{targetTeamId}")
    fun moveMember(
        @PathVariable sourceTeamId: UUID,
        @PathVariable targetTeamId: UUID,
        @PathVariable userId: UUID,
        @AuthenticationPrincipal jwt: Jwt,
    ): UserSummaryResponse = teamService.moveMember(
            sourceTeamId = sourceTeamId,
            targetTeamId = targetTeamId,
            userId = userId,
            jwt = jwt,
        )
}
