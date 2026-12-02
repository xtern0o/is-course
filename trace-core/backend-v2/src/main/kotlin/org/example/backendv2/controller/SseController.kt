package org.example.backendv2.controller

import org.example.backendv2.service.realtime.SseService
import org.springframework.http.MediaType
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter
import java.util.UUID

@RestController
@RequestMapping("/api/events")
class SseController(
    private val sseService: SseService,
) {
    /**
     * Подписаться на личные события
     */
    @GetMapping(
        "/me",
        produces = [MediaType.TEXT_EVENT_STREAM_VALUE],
    )
    fun subscribeCurrentUser(
        @AuthenticationPrincipal jwt: Jwt,
    ): SseEmitter =
        sseService.subscribeCurrentUser(jwt)

    /**
     * Подписаться на события проекта
     */
    @GetMapping(
        "/projects/{projectId}",
        produces = [MediaType.TEXT_EVENT_STREAM_VALUE],
    )
    fun subscribeProject(
        @PathVariable projectId: UUID,
        @AuthenticationPrincipal jwt: Jwt,
    ): SseEmitter =
        sseService.subscribeProject(projectId, jwt)

    /**
     * Подписаться на события назначения
     */
    @GetMapping(
        "/assignments/{assignmentId}",
        produces = [MediaType.TEXT_EVENT_STREAM_VALUE],
    )
    fun subscribeAssignment(
        @PathVariable assignmentId: UUID,
        @AuthenticationPrincipal jwt: Jwt,
    ): SseEmitter =
        sseService.subscribeAssignment(assignmentId, jwt)
}