package org.example.backendv2.service.submission

import org.example.backendv2.dto.moderation.request.UpdateContentModerationRequest
import org.example.backendv2.dto.submission.response.PendingReviewSubmissionResponse
import org.example.backendv2.dto.submission.response.SubmissionResponse
import org.example.backendv2.entity.Assignment
import org.example.backendv2.entity.SubmissionAttachment
import org.example.backendv2.entity.User
import org.example.backendv2.entity.enums.ContentModerationStatus
import org.example.backendv2.entity.enums.ProjectStatus
import org.example.backendv2.entity.enums.TeamMemberRole
import org.example.backendv2.entity.enums.TaskExecutionMode
import org.example.backendv2.entity.toResponse
import org.example.backendv2.repository.AssignmentRepository
import org.example.backendv2.repository.SubmissionAttachmentRepository
import org.example.backendv2.repository.SubmissionAttemptRepository
import org.example.backendv2.repository.TeamMemberRepository
import org.example.backendv2.repository.projection.PendingReviewSubmissionProjection
import org.example.backendv2.service.access.AccessPolicy
import org.example.backendv2.service.jwt.JwtService
import org.example.backendv2.service.project.ProjectService
import org.example.backendv2.service.realtime.RealtimeEventPublisher
import org.example.backendv2.service.realtime.RealtimeEventType
import org.example.backendv2.service.realtime.RealtimeScope
import org.example.backendv2.service.storage.StoredObject
import org.example.backendv2.service.team.TeamService
import org.springframework.data.domain.Pageable
import org.springframework.data.domain.Slice
import org.springframework.security.access.AccessDeniedException
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import org.example.backendv2.repository.projection.toResponse
import java.util.UUID

@Service
class SubmissionTransactionService(
    private val assignmentRepository: AssignmentRepository,
    private val submissionAttemptRepository: SubmissionAttemptRepository,
    private val submissionAttachmentRepository: SubmissionAttachmentRepository,
    private val teamMemberRepository: TeamMemberRepository,
    private val projectService: ProjectService,
    private val teamService: TeamService,
    private val jwtService: JwtService,
    private val accessPolicy: AccessPolicy,
    private val realtimeEventPublisher: RealtimeEventPublisher,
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
        val submissionId = submissionAttemptRepository.submitTask(
            assignmentId = assignmentId,
            submittedBy = authorId,
            content = content,
        )

        val submission = submissionAttemptRepository.findOneById(submissionId)
            ?: throw NoSuchElementException(
                "созданная попытка сдачи с id=$submissionId не найдена",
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

        submissionAttachmentRepository.saveAllAndFlush(attachments)
        publishSubmissionChanged(submission.assignment, submissionId)
        return submission.toResponse(attachments)
    }


    @Transactional(readOnly = true)
    fun getById(
        id: UUID,
        jwt: Jwt,
    ): SubmissionResponse {
        val submission = submissionAttemptRepository.findById(id)
            .orElseThrow {
                NoSuchElementException(
                    "попытка сдачи с id=$id не найдена",
                )
            }

        checkSubmissionVisible(
            submission = submission,
            jwt = jwt,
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
        jwt: Jwt,
        pageable: Pageable,
    ): Slice<SubmissionResponse> {
        val ssoSubject = jwtService.getSubject(jwt)
        val assignment = requireAssignment(assignmentId)

        teamService.checkMemberManagerOrAdminAccess(
            team = assignment.team,
            jwt = jwt,
        )

        val submissions = if (canViewAllAttempts(assignment, jwt)) {
            submissionAttemptRepository.findAllByAssignmentIdOrderBySubmittedAtDesc(
                assignmentId = assignmentId,
                pageable = pageable,
            )
        } else {
            submissionAttemptRepository
                .findAllByAssignmentIdAndSubmittedBySsoSubjectOrderByAttemptNumberDesc(
                    assignmentId = assignmentId,
                    ssoSubject = ssoSubject,
                    pageable = pageable,
                )
        }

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

    @Transactional
    fun updateModeration(
        id: UUID,
        request: UpdateContentModerationRequest,
        moderator: User,
    ): SubmissionResponse {
        val submission = submissionAttemptRepository.findOneById(id)
            ?: throw NoSuchElementException(
                "попытка сдачи с id=$id не найдена",
            )

        submission.moderation.update(
            blocked = request.blocked,
            reason = request.reason,
            moderator = moderator,
        )

        val attachments = submissionAttachmentRepository
            .findAllBySubmissionIdOrderByUploadedAtAsc(id)

        publishSubmissionChanged(submission.assignment, id)
        return submission.toResponse(attachments)
    }

    @Transactional(readOnly = true)
    fun getAttachmentForDownload(
        attachmentId: UUID,
        jwt: Jwt,
    ): AttachmentDownloadInfo {
        val attachment = submissionAttachmentRepository
            .findById(attachmentId)
            .orElseThrow {
                NoSuchElementException(
                    "вложение с id=$attachmentId не найдено",
                )
            }

        checkSubmissionVisible(
            submission = attachment.submission,
            jwt = jwt,
        )

        if (
            attachment.submission.moderation.status ==
            ContentModerationStatus.BLOCKED
        ) {
            throw AccessDeniedException(
                "вложения заблокированной попытки недоступны",
            )
        }

        return AttachmentDownloadInfo(
            objectKey = attachment.objectKey,
            originalName = attachment.originalName,
            contentType = attachment.mimeType,
            sizeBytes = attachment.sizeBytes,
        )
    }

    @Transactional(readOnly = true)
    fun getPendingReview(
        ssoSubject: String,
        projectId: UUID?,
        teamId: UUID?,
        pageable: Pageable,
    ): Slice<PendingReviewSubmissionResponse> =
        submissionAttemptRepository
            .findPendingReview(
                ssoSubject = ssoSubject,
                captainRole = TeamMemberRole.CAPTAIN,
                projectStatus = ProjectStatus.ACTIVE,
                visibleModerationStatus = ContentModerationStatus.VISIBLE,
                projectId = projectId,
                projectFilterDisabled = projectId == null,
                teamId = teamId,
                teamFilterDisabled = teamId == null,
                pageable = pageable,
            )
            .map(PendingReviewSubmissionProjection::toResponse)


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
        projectService.checkActive(assignment.team.project)

        val teamId = requireNotNull(assignment.team.id)

        // Статус COMPLETED намеренно не запрещаем:
        // по принятому ранее решению повторная сдача после проверки допустима

        if (!teamMemberRepository.existsByTeamIdAndUserId(teamId = teamId, userId = authorId)) {
            throw AccessDeniedException(
                "пользователь не является участником назначенной команды",
            )
        }
    }

    fun checkSubmissionVisible(
        submission: org.example.backendv2.entity.SubmissionAttempt,
        jwt: Jwt,
    ) {
        val assignment = submission.assignment
        val ssoSubject = jwtService.getSubject(jwt)

        teamService.checkMemberManagerOrAdminAccess(
            team = assignment.team,
            jwt = jwt,
        )

        if (
            !accessPolicy.isAdmin(jwt) &&
            assignment.task.executionMode == TaskExecutionMode.INDIVIDUAL &&
            submission.submittedBy.ssoSubject != ssoSubject &&
            !canReviewTeam(assignment, ssoSubject)
        ) {
            throw AccessDeniedException(
                "индивидуальная попытка недоступна пользователю",
            )
        }
    }

    fun canViewAllAttempts(
        assignment: Assignment,
        jwt: Jwt,
    ): Boolean =
        accessPolicy.isAdmin(jwt) ||
                assignment.task.executionMode == TaskExecutionMode.TEAM ||
                canReviewTeam(assignment, jwtService.getSubject(jwt))

    private fun canReviewTeam(
        assignment: Assignment,
        ssoSubject: String,
    ): Boolean {
        if (assignment.team.project.manager.ssoSubject == ssoSubject) {
            return true
        }

        return teamMemberRepository
            .existsByTeamIdAndUserSsoSubjectAndMembershipRole(
                teamId = requireNotNull(assignment.team.id),
                ssoSubject = ssoSubject,
                membershipRole = TeamMemberRole.CAPTAIN,
            )
    }

    private fun publishSubmissionChanged(
        assignment: Assignment,
        submissionId: UUID,
    ) {
        val assignmentId = requireNotNull(assignment.id)
        val teamId = requireNotNull(assignment.team.id)
        val projectId = requireNotNull(assignment.team.project.id)
        val recipientIds = buildSet {
            add(requireNotNull(assignment.team.project.manager.id))
            addAll(teamMemberRepository.findUserIdsByTeamId(teamId))
        }

        realtimeEventPublisher.publish(
            type = RealtimeEventType.SUBMISSIONS_CHANGED,
            scope = RealtimeScope.ASSIGNMENT,
            scopeId = assignmentId,
            aggregateId = assignmentId,
            entityId = submissionId,
        )
        realtimeEventPublisher.publish(
            type = RealtimeEventType.SUBMISSIONS_CHANGED,
            scope = RealtimeScope.PROJECT,
            scopeId = projectId,
            aggregateId = teamId,
            entityId = submissionId,
        )
        realtimeEventPublisher.publishToUsers(
            type = RealtimeEventType.SUBMISSIONS_CHANGED,
            userIds = recipientIds,
            aggregateId = assignmentId,
            entityId = submissionId,
        )
    }
}
