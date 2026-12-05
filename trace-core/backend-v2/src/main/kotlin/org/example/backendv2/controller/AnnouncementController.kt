package org.example.backendv2.controller

import jakarta.validation.Valid
import org.example.backendv2.dto.announcement.request.CreateAnnouncementRequest
import org.example.backendv2.dto.announcement.response.AnnouncementResponse
import org.example.backendv2.service.task.AnnouncementService
import org.springframework.data.domain.Pageable
import org.springframework.data.domain.Slice
import org.springframework.data.web.PageableDefault
import org.springframework.http.HttpStatus
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import java.util.UUID

@RestController
@RequestMapping("/api/announcements")
class AnnouncementController(
    private val announcementService: AnnouncementService,
) {
    /**
     * Опубликовать объявление
     */
    @PostMapping("/task/{taskId}")
    @ResponseStatus(HttpStatus.CREATED)
    fun create(
        @PathVariable taskId: UUID,
        @Valid @RequestBody request: CreateAnnouncementRequest,
        @AuthenticationPrincipal jwt: Jwt,
    ): AnnouncementResponse =
        announcementService.create(taskId, request, jwt)

    /**
     * Получить объявление
     */
    @GetMapping("/{id}")
    fun getById(
        @PathVariable id: UUID,
        @AuthenticationPrincipal jwt: Jwt,
    ): AnnouncementResponse =
        announcementService.getById(id, jwt)

    /**
     * Получить объявления задания
     */
    @GetMapping("/task/{taskId}")
    fun getByTaskId(
        @PathVariable taskId: UUID,
        @PageableDefault(size = 20)
        pageable: Pageable,
        @AuthenticationPrincipal jwt: Jwt,
    ): Slice<AnnouncementResponse> =
        announcementService.getByTaskId(
            taskId = taskId,
            pageable = pageable,
            jwt = jwt,
        )

    /**
     * Получить объявления команды
     */
    @GetMapping("/team/{teamId}")
    fun getByTeamId(
        @PathVariable teamId: UUID,
        @PageableDefault(size = 20)
        pageable: Pageable,
        @AuthenticationPrincipal jwt: Jwt,
    ): Slice<AnnouncementResponse> =
        announcementService.getByTeamId(
            teamId = teamId,
            pageable = pageable,
            jwt = jwt,
        )
}
