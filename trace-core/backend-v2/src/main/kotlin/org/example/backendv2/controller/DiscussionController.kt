package org.example.backendv2.controller

import jakarta.validation.Valid
import org.example.backendv2.dto.discussion_message.request.CreateDiscussionMessageRequest
import org.example.backendv2.dto.discussion_message.request.UpdateDiscussionMessageRequest
import org.example.backendv2.dto.moderation.request.UpdateContentModerationRequest
import org.example.backendv2.dto.discussion_message.response.DiscussionMessageResponse
import org.example.backendv2.service.discussion_message.DiscussionService
import org.springframework.data.domain.Pageable
import org.springframework.data.domain.Slice
import org.springframework.data.web.PageableDefault
import org.springframework.http.HttpStatus
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PatchMapping
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import java.util.UUID

@RestController
@RequestMapping("/api/discussion-messages")
class DiscussionController(
    private val discussionService: DiscussionService,
) {
    /**
     * Добавить сообщение в обсуждение
     */
    @PostMapping("/assignment/{assignmentId}")
    @ResponseStatus(HttpStatus.CREATED)
    fun create(
        @PathVariable assignmentId: UUID,
        @Valid @RequestBody request: CreateDiscussionMessageRequest,
        @AuthenticationPrincipal jwt: Jwt,
    ): DiscussionMessageResponse =
        discussionService.create(assignmentId, request, jwt)

    /**
     * Получить сообщение
     */
    @GetMapping("/{id}")
    fun getById(
        @PathVariable id: UUID,
        @AuthenticationPrincipal jwt: Jwt,
    ): DiscussionMessageResponse =
        discussionService.getById(id, jwt)

    /**
     * Изменить своё сообщение
     */
    @PatchMapping("/{id}")
    fun update(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateDiscussionMessageRequest,
        @AuthenticationPrincipal jwt: Jwt,
    ): DiscussionMessageResponse =
        discussionService.update(id, request, jwt)

    /**
     * Изменить видимость сообщения
     */
    @PutMapping("/{id}/moderation")
    fun updateModeration(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateContentModerationRequest,
        @AuthenticationPrincipal jwt: Jwt,
    ): DiscussionMessageResponse =
        discussionService.updateModeration(id, request, jwt)

    /**
     * Получить обсуждение назначения
     */
    @GetMapping("/assignment/{assignmentId}")
    fun getByAssignmentId(
        @PathVariable assignmentId: UUID,
        @PageableDefault(size = 50)
        pageable: Pageable,
        @AuthenticationPrincipal jwt: Jwt,
    ): Slice<DiscussionMessageResponse> =
        discussionService.getByAssignmentId(
            assignmentId = assignmentId,
            pageable = pageable,
            jwt = jwt,
        )
}
