package org.example.backendv2.service.discussion_message

import org.example.backendv2.dto.discussion_message.request.CreateDiscussionMessageRequest
import org.example.backendv2.dto.discussion_message.request.UpdateDiscussionMessageRequest
import org.example.backendv2.dto.discussion_message.response.DiscussionMessageResponse
import org.example.backendv2.entity.DiscussionMessage
import org.example.backendv2.entity.Review
import org.example.backendv2.entity.SubmissionAttempt
import org.example.backendv2.entity.toResponse
import org.example.backendv2.repository.DiscussionMessageRepository
import org.example.backendv2.repository.SubmissionAttemptRepository
import org.example.backendv2.service.assignment.AssignmentService
import org.example.backendv2.service.jwt.JwtService
import org.example.backendv2.service.project.ProjectService
import org.example.backendv2.service.review.ReviewService
import org.example.backendv2.service.team.TeamService
import org.example.backendv2.service.user.UserService
import org.springframework.data.domain.Pageable
import org.springframework.data.domain.Slice
import org.springframework.security.access.AccessDeniedException
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

@Service
class DiscussionService(
    private val discussionMessageRepository: DiscussionMessageRepository,
    private val submissionAttemptRepository: SubmissionAttemptRepository,
    private val assignmentService: AssignmentService,
    private val reviewService: ReviewService,
    private val projectService: ProjectService,
    private val teamService: TeamService,
    private val userService: UserService,
    private val jwtService: JwtService,
) {
    @PreAuthorize("isAuthenticated()")
    @Transactional
    fun create(
        assignmentId: UUID,
        request: CreateDiscussionMessageRequest,
        jwt: Jwt,
    ): DiscussionMessageResponse {
        check(
            request.submissionId == null ||
                    request.reviewId == null,
        ) {
            "сообщение не может одновременно относиться к сдаче и проверке"
        }

        val assignment = assignmentService.requireById(assignmentId)
        val ssoSubject = jwtService.getSubject(jwt)

        teamService.checkMemberOrManagerAccess(
            team = assignment.team,
            ssoSubject = ssoSubject,
        )

        projectService.checkActive(assignment.team.project)

        val submission = request.submissionId?.let {
            requireSubmission(
                id = it,
                assignmentId = assignmentId,
            )
        }

        val review = request.reviewId?.let {
            requireReview(
                id = it,
                assignmentId = assignmentId,
            )
        }

        val message = DiscussionMessage(
            assignment = assignment,
            author = userService.requireCurrentUser(jwt),
            submission = submission,
            review = review,
            content = request.content.trim(),
        )

        return discussionMessageRepository
            .saveAndFlush(message)
            .toResponse()
    }

    @PreAuthorize("isAuthenticated()")
    @Transactional(readOnly = true)
    fun getById(
        id: UUID,
        jwt: Jwt,
    ): DiscussionMessageResponse {
        val message = discussionMessageRepository.findOneById(id)
            ?: throw NoSuchElementException(
                "сообщение с id=$id не найдено",
            )

        teamService.checkMemberOrManagerAccess(
            team = message.assignment.team,
            ssoSubject = jwtService.getSubject(jwt),
        )

        return message.toResponse()
    }

    @PreAuthorize("isAuthenticated()")
    @Transactional
    fun update(
        id: UUID,
        request: UpdateDiscussionMessageRequest,
        jwt: Jwt,
    ): DiscussionMessageResponse {
        val message = discussionMessageRepository.findOneById(id)
            ?: throw NoSuchElementException(
                "сообщение с id=$id не найдено",
            )
        val ssoSubject = jwtService.getSubject(jwt)

        teamService.checkMemberOrManagerAccess(
            team = message.assignment.team,
            ssoSubject = ssoSubject,
        )
        projectService.checkActive(message.assignment.team.project)

        if (message.author.ssoSubject != ssoSubject) {
            throw AccessDeniedException(
                "изменять сообщение может только его автор",
            )
        }

        message.content = request.content.trim()

        return message.toResponse()
    }

    @PreAuthorize("isAuthenticated()")
    @Transactional(readOnly = true)
    fun getByAssignmentId(
        assignmentId: UUID,
        pageable: Pageable,
        jwt: Jwt,
    ): Slice<DiscussionMessageResponse> {
        val assignment = assignmentService.requireById(assignmentId)

        teamService.checkMemberOrManagerAccess(
            team = assignment.team,
            ssoSubject = jwtService.getSubject(jwt),
        )

        return discussionMessageRepository
            .findAllByAssignmentIdOrderByCreatedAtDesc(
                assignmentId = assignmentId,
                pageable = pageable,
            )
            .map { it.toResponse() }
    }

    private fun requireSubmission(id: UUID, assignmentId: UUID): SubmissionAttempt {
        val submission = submissionAttemptRepository.findById(id)
            .orElseThrow {
                NoSuchElementException(
                    "попытка сдачи с id=$id не найдена",
                )
            }

        check(submission.assignment.id == assignmentId) {
            "попытка сдачи не относится к указанному назначению"
        }

        return submission
    }

    private fun requireReview(id: UUID, assignmentId: UUID): Review {
        val review = reviewService.requireById(id)

        check(review.submission.assignment.id == assignmentId) {
            "результат проверки не относится к указанному назначению"
        }

        return review
    }
}
