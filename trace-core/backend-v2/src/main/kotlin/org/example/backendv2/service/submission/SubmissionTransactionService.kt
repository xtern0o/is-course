package org.example.backendv2.service.submission

import org.example.backendv2.dto.submission.response.SubmissionResponse
import org.example.backendv2.entity.Assignment
import org.example.backendv2.entity.SubmissionAttachment
import org.example.backendv2.entity.SubmissionAttempt
import org.example.backendv2.entity.enums.AssignmentStatus
import org.example.backendv2.entity.enums.ProjectStatus
import org.example.backendv2.entity.toResponse
import org.example.backendv2.repository.AssignmentRepository
import org.example.backendv2.repository.SubmissionAttachmentRepository
import org.example.backendv2.repository.SubmissionAttemptRepository
import org.example.backendv2.repository.TeamMemberRepository
import org.example.backendv2.service.storage.StoredObject
import org.example.backendv2.service.user.UserService
import org.springframework.data.domain.Pageable
import org.springframework.data.domain.Slice
import org.springframework.security.access.AccessDeniedException
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

class SubmissionTransactionService(
    private val assignmentRepository: AssignmentRepository,
    private val submissionAttemptRepository: SubmissionAttemptRepository,
    private val submissionAttachmentRepository: SubmissionAttachmentRepository,
    private val teamMemberRepository: TeamMemberRepository,
    private val userService: UserService,
) {
    @Transactional(readOnly = true)
    fun checkCanSubmit(
        assignmentId: UUID,
        authorId: UUID,
    ) {
        val assignment = requireAssignment(assignmentId)
        checkSubmissionAllowed(assignment, authorId)
    }

    /**
     * Атомарно создаёт новую попытку сдачи и сохраняет метаданные
     * предварительно загруженных вложений
     *
     * Назначение блокируется до завершения транзакции, чтобы параллельные
     * запросы не получили одинаковый номер попытки
     *
     * При ошибке изменения бд откатываются, а удаление файлов из хранилища выполняется
     * вызывающим [SubmissionTransactionService].
     */
    @Transactional
    fun create(
        assignmentId: UUID,
        authorId: UUID,
        content: String?,
        storedObjects: List<StoredObject>,
    ): SubmissionResponse {

        // тут блокируется только одно назначение и только на время короткой
        // транзакции БД, S3 посылка к этому моменту уже успешно завершена
        val assignment = assignmentRepository.findOneById(assignmentId)
            ?: throw NoSuchElementException(
                "назначение с id=$assignmentId не найдено",
            )

        // повторно проверяем, мало ли пользователя во время загрузки
        // удалили из команды или проекта
        checkSubmissionAllowed(assignment, authorId)

        val author = userService.requireById(authorId)

        val nextAttemptNumber = submissionAttemptRepository
            .findFirstByAssignmentIdOrderByAttemptNumberDesc(assignmentId)
            ?.attemptNumber
            ?.plus(1)
            ?: 1

        val submission = submissionAttemptRepository.save(
            SubmissionAttempt(
                assignment = assignment,
                submittedBy = author,
                attemptNumber = nextAttemptNumber,
                content = content,
            ),
        )

        val attachments = storedObjects.map { storedObject ->
            SubmissionAttachment(
                submission = submission,
                objectKey = storedObject.objectKey,
                originalName = storedObject.originalName,
                mimeType = storedObject.contentType,
                sizeBytes = storedObject.sizeBytes,
            )
        }

        assignment.apply {
            status = AssignmentStatus.SUBMITTED
            completedAt = null
        }

        submissionAttachmentRepository.saveAllAndFlush(attachments)
        return submission.toResponse(attachments)
    }


    @Transactional(readOnly = true)
    fun getById(
        id: UUID,
        ssoSubject: String,
    ): SubmissionResponse {
        val submission = submissionAttemptRepository.findById(id)
            .orElseThrow {
                NoSuchElementException(
                    "попытка сдачи с id=$id не найдена",
                )
            }

        checkSubmissionVisible(
            assignment = submission.assignment,
            ssoSubject = ssoSubject,
        )

        val attachments = submissionAttachmentRepository.findAllBySubmissionIdOrderByUploadedAtAsc(id)

        return submission.toResponse(attachments)
    }

    /**
     * Получить испторию загрузок пользователя
     */
    @Transactional(readOnly = true)
    fun getHistory(
        assignmentId: UUID,
        ssoSubject: String,
        pageable: Pageable,
    ): Slice<SubmissionResponse> {
        val assignment = requireAssignment(assignmentId)

        checkSubmissionVisible(
            assignment = assignment,
            ssoSubject = ssoSubject,
        )

        val submissions = submissionAttemptRepository
            .findAllByAssignmentIdOrderByAttemptNumberDesc(
                assignmentId = assignmentId,
                pageable = pageable,
            )

        val submissionIds = submissions.content
            .map { requireNotNull(it.id) }

        /*
         * Нужно превратить этот список:
         *     Attachment(id = "file-1", submission.id = "submission-1"),
         *     Attachment(id = "file-2", submission.id = "submission-1"),
         *     Attachment(id = "file-3", submission.id = "submission-2"),
         * В эту мапу:
         *     "submission-1" to listOf(file1, file2),
         *     "submission-2" to listOf(file3),
         */
        val attachmentsBySubmissionId = if (submissionIds.isEmpty()) {
            emptyMap()
        } else {
            submissionAttachmentRepository
                .findAllBySubmissionIdInOrderByUploadedAtAsc(submissionIds)
                .groupBy { requireNotNull(it.submission.id) }
        }

        return submissions.map { submission ->
            submission.toResponse(
                attachmentsBySubmissionId[
                    requireNotNull(submission.id)
                ].orEmpty(),
            )
        }
    }

    @Transactional(readOnly = true)
    fun getAttachmentForDownload(
        attachmentId: UUID,
        ssoSubject: String,
    ): AttachmentDownloadInfo {
        val attachment = submissionAttachmentRepository
            .findById(attachmentId)
            .orElseThrow {
                NoSuchElementException(
                    "вложение с id=$attachmentId не найдено",
                )
            }

        checkSubmissionVisible(
            assignment = attachment.submission.assignment,
            ssoSubject = ssoSubject,
        )

        return AttachmentDownloadInfo(
            objectKey = attachment.objectKey,
            originalName = attachment.originalName,
            contentType = attachment.mimeType,
            sizeBytes = attachment.sizeBytes,
        )
    }


    private fun requireAssignment(id: UUID): Assignment =
        assignmentRepository.findById(id)
            .orElseThrow {
                NoSuchElementException(
                    "назначение с id=$id не найдено",
                )
            }

    private fun checkSubmissionAllowed(
        assignment: Assignment,
        authorId: UUID,
    ) {
        check(assignment.team.project.status == ProjectStatus.ACTIVE) {
            "сдавать задания можно только в активном проекте"
        }

        val teamId = requireNotNull(assignment.team.id)

        // Статус COMPLETED намеренно не запрещаем:
        // по принятому ранее решению повторная сдача после проверки допустима

        if (!teamMemberRepository.existsByTeamIdAndUserId(teamId = teamId, userId = authorId)) {
            throw AccessDeniedException(
                "пользователь не является участником назначенной команды",
            )
        }
    }

    private fun checkSubmissionVisible(
        assignment: Assignment,
        ssoSubject: String,
    ) {
        val teamId = requireNotNull(assignment.team.id)

        val member = teamMemberRepository.existsByTeamIdAndUserSsoSubject(
            teamId = teamId,
            ssoSubject = ssoSubject
        )

        val manager = assignment.team.project.manager.ssoSubject == ssoSubject

        if (!member && !manager) {
            throw AccessDeniedException(
                "история сдачи недоступна пользователю",
            )
        }
    }
}