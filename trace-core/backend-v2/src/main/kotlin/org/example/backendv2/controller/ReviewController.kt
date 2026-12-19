package org.example.backendv2.controller

import jakarta.validation.Valid
import org.example.backendv2.dto.moderation.request.UpdateContentModerationRequest
import org.example.backendv2.dto.review.request.ReviewSubmissionRequest
import org.example.backendv2.dto.review.response.ReviewResponse
import org.example.backendv2.dto.review.response.ReviewSummaryResponse
import org.example.backendv2.entity.enums.ReviewDecision
import org.example.backendv2.service.review.ReviewService
import org.springframework.data.domain.Pageable
import org.springframework.data.domain.Slice
import org.springframework.data.web.PageableDefault
import org.springframework.http.HttpStatus
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.GetMapping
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
@RequestMapping("/api/reviews")
class ReviewController(
    private val reviewService: ReviewService,
) {
    /**
     * Проверить попытку сдачи
     */
    @PostMapping("/submission/{submissionId}")
    @ResponseStatus(HttpStatus.CREATED)
    fun review(
        @PathVariable submissionId: UUID,
        @Valid @RequestBody request: ReviewSubmissionRequest,
        @AuthenticationPrincipal jwt: Jwt,
    ): ReviewResponse =
        reviewService.review(submissionId, request, jwt)

    /**
     * Получить проверки текущего пользователя
     */
    @GetMapping("/me")
    fun getCurrentUserReviews(
        @RequestParam(required = false)
        projectId: UUID?,

        @RequestParam(required = false)
        teamId: UUID?,

        @RequestParam(required = false)
        decision: ReviewDecision?,

        @PageableDefault(size = 20)
        pageable: Pageable,

        @AuthenticationPrincipal jwt: Jwt,
    ): Slice<ReviewSummaryResponse> =
        reviewService.getCurrentUserReviews(
            projectId = projectId,
            teamId = teamId,
            decision = decision,
            pageable = pageable,
            jwt = jwt,
        )

    /**
     * Изменить видимость комментария проверки
     */
    @PutMapping("/{id}/moderation")
    fun updateModeration(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateContentModerationRequest,
        @AuthenticationPrincipal jwt: Jwt,
    ): ReviewResponse =
        reviewService.updateModeration(id, request, jwt)

    /**
     * Получить результат проверки
     */
    @GetMapping("/{id}")
    fun getById(
        @PathVariable id: UUID,
        @AuthenticationPrincipal jwt: Jwt,
    ): ReviewResponse =
        reviewService.getById(id, jwt)

    /**
     * Получить проверку попытки
     */
    @GetMapping("/submission/{submissionId}")
    fun getBySubmissionId(
        @PathVariable submissionId: UUID,
        @AuthenticationPrincipal jwt: Jwt,
    ): ReviewResponse =
        reviewService.getBySubmissionId(submissionId, jwt)
}