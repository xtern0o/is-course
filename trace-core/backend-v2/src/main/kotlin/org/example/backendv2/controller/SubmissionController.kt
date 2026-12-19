package org.example.backendv2.controller

import jakarta.validation.Valid
import org.example.backendv2.dto.moderation.request.UpdateContentModerationRequest
import org.example.backendv2.dto.submission.request.CreateSubmissionRequest
import org.example.backendv2.dto.submission.response.PendingReviewSubmissionResponse
import org.example.backendv2.dto.submission.response.SubmissionResponse
import org.example.backendv2.service.submission.SubmissionService
import org.springframework.core.io.Resource
import org.springframework.data.domain.Pageable
import org.springframework.data.domain.Slice
import org.springframework.data.domain.Sort
import org.springframework.data.web.PageableDefault
import org.springframework.http.ContentDisposition
import org.springframework.http.HttpHeaders
import org.springframework.http.HttpStatus
import org.springframework.http.MediaType
import org.springframework.http.ResponseEntity
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RequestPart
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import org.springframework.web.multipart.MultipartFile
import java.nio.charset.StandardCharsets
import java.util.UUID

@RestController
@RequestMapping("/api/submissions")
class SubmissionController(
    private val submissionService: SubmissionService,
) {
    /**
     * Отправить попытку сдачи
     */
    @PostMapping(
        "/assignment/{assignmentId}",
        consumes = [MediaType.MULTIPART_FORM_DATA_VALUE],
    )
    @ResponseStatus(HttpStatus.CREATED)
    fun submit(
        @PathVariable assignmentId: UUID,
        @Valid @RequestPart("request")
        request: CreateSubmissionRequest,
        @RequestPart(
            name = "files",
            required = false,
        )
        files: List<MultipartFile>?,
        @AuthenticationPrincipal jwt: Jwt,
    ): SubmissionResponse =
        submissionService.submit(
            assignmentId = assignmentId,
            request = request,
            files = files.orEmpty(),
            jwt = jwt,
        )

    /**
     * Получить попытку сдачи
     */
    @GetMapping("/{id}")
    fun getById(
        @PathVariable id: UUID,
        @AuthenticationPrincipal jwt: Jwt,
    ): SubmissionResponse =
        submissionService.getById(id, jwt)

    /**
     * Получить историю сдач
     */
    @GetMapping("/assignment/{assignmentId}")
    fun getHistory(
        @PathVariable assignmentId: UUID,
        @PageableDefault(size = 20) pageable: Pageable,
        @AuthenticationPrincipal jwt: Jwt,
    ): Slice<SubmissionResponse> =
        submissionService.getHistory(
            assignmentId = assignmentId,
            pageable = pageable,
            jwt = jwt,
        )

    /**
     * Скачать вложение
     */
    @GetMapping("/attachments/{attachmentId}")
    fun downloadAttachment(
        @PathVariable attachmentId: UUID,
        @AuthenticationPrincipal jwt: Jwt,
    ): ResponseEntity<Resource> {
        val attachment = submissionService.downloadAttachment(
            attachmentId = attachmentId,
            jwt = jwt,
        )

        val contentType = runCatching {
            MediaType.parseMediaType(attachment.contentType)
        }.getOrDefault(MediaType.APPLICATION_OCTET_STREAM)

        val disposition = ContentDisposition
            .attachment()
            .filename(
                attachment.originalName,
                StandardCharsets.UTF_8,
            )
            .build()

        return ResponseEntity.ok()
            .contentType(contentType)
            .contentLength(attachment.sizeBytes)
            .header(
                HttpHeaders.CONTENT_DISPOSITION,
                disposition.toString(),
            )
            .body(attachment.resource)
    }

    /**
     * Изменить видимость содержимого попытки
     */
    @PutMapping("/{id}/moderation")
    fun updateModeration(
        @PathVariable id: UUID,
        @Valid @RequestBody request: UpdateContentModerationRequest,
        @AuthenticationPrincipal jwt: Jwt,
    ): SubmissionResponse =
        submissionService.updateModeration(id, request, jwt)

    /**
     * Получить попытки, ожидающие проверки
     */
    @GetMapping("/pending-review")
    fun getPendingReview(
        @RequestParam(required = false)
        projectId: UUID?,

        @RequestParam(required = false)
        teamId: UUID?,

        @PageableDefault(
            size = 20,
            sort = ["submittedAt"],
            direction = Sort.Direction.ASC,
        )
        pageable: Pageable,

        @AuthenticationPrincipal jwt: Jwt,
    ): Slice<PendingReviewSubmissionResponse> =
        submissionService.getPendingReview(
            projectId = projectId,
            teamId = teamId,
            pageable = pageable,
            jwt = jwt,
        )
}