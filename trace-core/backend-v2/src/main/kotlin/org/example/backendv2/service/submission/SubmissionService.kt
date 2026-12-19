package org.example.backendv2.service.submission

import org.example.backendv2.dto.moderation.request.UpdateContentModerationRequest
import org.example.backendv2.dto.submission.request.CreateSubmissionRequest
import org.example.backendv2.dto.submission.response.PendingReviewSubmissionResponse
import org.example.backendv2.dto.submission.response.SubmissionResponse
import org.example.backendv2.service.jwt.JwtService
import org.example.backendv2.service.storage.StorageService
import org.example.backendv2.service.user.UserService
import org.slf4j.LoggerFactory
import org.springframework.data.domain.Pageable
import org.springframework.data.domain.Slice
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.stereotype.Service
import org.springframework.web.multipart.MultipartFile
import java.util.UUID

@Service
class SubmissionService(
    private val transactionService: SubmissionTransactionService,
    private val storageService: StorageService,
    private val userService: UserService,
    private val jwtService: JwtService,
) {
    @PreAuthorize("isAuthenticated()")
    fun submit(
        assignmentId: UUID,
        request: CreateSubmissionRequest,
        files: List<MultipartFile>,
        jwt: Jwt,
    ): SubmissionResponse {
        require(files.size <= MAX_FILES_PER_SUBMISSION) {
            "к одной попытке можно прикрепить не более $MAX_FILES_PER_SUBMISSION файлов"
        }

        val content = request.content
            ?.trim()
            ?.takeIf { it.isNotEmpty() }

        /*
         * к сожалению это нельзя полноценно проверить через @Valid,
         * потому что content находится в DTO, а files передаются отдельной multipart-частью..
         */
        require(content != null || files.isNotEmpty()) {
            "попытка должна содержать текст или хотя бы один файл"
        }

        val author = userService.requireCurrentUser(jwt)
        val authorId = requireNotNull(author.id)

        transactionService.checkCanSubmit(
            assignmentId = assignmentId,
            authorId = authorId,
        )

        val operationId = UUID.randomUUID()

        // все ключи создаются до загрузки для компенсации
        val uploadPlan = files.map { file ->
            PlannedUpload(
                objectKey = createObjectKey(
                    assignmentId = assignmentId,
                    operationId = operationId,
                ),
                file = file,
            )
        }

        return try {
            val storedObjects = uploadPlan.map { upload ->
                storageService.upload(
                    objectKey = upload.objectKey,
                    file = upload.file,
                )
            }

            transactionService.create(
                assignmentId = assignmentId,
                authorId = authorId,
                content = content,
                storedObjects = storedObjects,
            )
        } catch (exception: Exception) {
            compensateStorage(
                objectKeys = uploadPlan.map(PlannedUpload::objectKey),
                originalException = exception,
            )

            throw exception
        }
    }

    @PreAuthorize("isAuthenticated()")
    fun getById(
        id: UUID,
        jwt: Jwt,
    ): SubmissionResponse =
        transactionService.getById(
            id = id,
            jwt = jwt,
        )

    @PreAuthorize("isAuthenticated()")
    fun getHistory(
        assignmentId: UUID,
        pageable: Pageable,
        jwt: Jwt,
    ): Slice<SubmissionResponse> =
        transactionService.getHistory(
            assignmentId = assignmentId,
            jwt = jwt,
            pageable = pageable,
        )

    @PreAuthorize("isAuthenticated()")
    fun downloadAttachment(
        attachmentId: UUID,
        jwt: Jwt,
    ): DownloadedAttachment {
        val attachment = transactionService.getAttachmentForDownload(
            attachmentId = attachmentId,
            jwt = jwt,
        )

        return DownloadedAttachment(
            resource = storageService.download(attachment.objectKey),
            originalName = attachment.originalName,
            contentType = attachment.contentType,
            sizeBytes = attachment.sizeBytes,
        )
    }

    @PreAuthorize("hasRole('ADMIN')")
    fun updateModeration(
        id: UUID,
        request: UpdateContentModerationRequest,
        jwt: Jwt,
    ): SubmissionResponse =
        transactionService.updateModeration(
            id = id,
            request = request,
            moderator = userService.requireCurrentUser(jwt),
        )

    @PreAuthorize("isAuthenticated()")
    fun getPendingReview(
        projectId: UUID?,
        teamId: UUID?,
        pageable: Pageable,
        jwt: Jwt,
    ): Slice<PendingReviewSubmissionResponse> =
        transactionService.getPendingReview(
            ssoSubject = jwtService.getSubject(jwt),
            projectId = projectId,
            teamId = teamId,
            pageable = pageable,
        )


    private fun createObjectKey(
        assignmentId: UUID,
        operationId: UUID,
    ): String = "submissions/$assignmentId/$operationId/${UUID.randomUUID()}"

    /**
     * saga-компенсация - попытка удаления созданных файлов при ошибке
     */
    private fun compensateStorage(
        objectKeys: List<String>,
        originalException: Exception,
    ) {
        objectKeys.asReversed().forEach { objectKey ->
            runCatching {
                storageService.delete(objectKey)
            }.onFailure { compensationException ->

                originalException.addSuppressed(compensationException)

                logger.error(
                    "Не удалось удалить объект {} при компенсации",
                    objectKey,
                    compensationException,
                )
            }
        }
    }

    private data class PlannedUpload(
        val objectKey: String,
        val file: MultipartFile,
    )

    private companion object {
        const val MAX_FILES_PER_SUBMISSION = 10
        val logger = LoggerFactory.getLogger(SubmissionService::class.java)
    }

}