package org.example.backendv2.service.review

import org.example.backendv2.dto.moderation.request.UpdateContentModerationRequest
import org.example.backendv2.dto.review.request.ReviewSubmissionRequest
import org.example.backendv2.dto.review.response.ReviewResponse
import org.example.backendv2.dto.review.response.ReviewSummaryResponse
import org.example.backendv2.entity.Review
import org.example.backendv2.entity.enums.ContentModerationStatus
import org.example.backendv2.entity.enums.ReviewDecision
import org.example.backendv2.entity.toResponse
import org.example.backendv2.repository.ReviewRepository
import org.example.backendv2.repository.SubmissionAttemptRepository
import org.example.backendv2.repository.TeamMemberRepository
import org.example.backendv2.repository.projection.toResponse
import org.example.backendv2.service.jwt.JwtService
import org.example.backendv2.service.project.ProjectService
import org.example.backendv2.service.realtime.RealtimeEventPublisher
import org.example.backendv2.service.realtime.RealtimeEventType
import org.example.backendv2.service.realtime.RealtimeScope
import org.example.backendv2.service.submission.SubmissionTransactionService
import org.example.backendv2.service.team.TeamService
import org.example.backendv2.service.user.UserService
import org.springframework.data.domain.Pageable
import org.springframework.data.domain.Slice
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

@Service
class ReviewService(
    private val reviewRepository: ReviewRepository,
    private val submissionAttemptRepository: SubmissionAttemptRepository,
    private val teamMemberRepository: TeamMemberRepository,
    private val projectService: ProjectService,
    private val teamService: TeamService,
    private val userService: UserService,
    private val jwtService: JwtService,
    private val realtimeEventPublisher: RealtimeEventPublisher,
    private val submissionTransactionService: SubmissionTransactionService,
) {
    @PreAuthorize("isAuthenticated()")
    @Transactional
    fun review(
        submissionId: UUID,
        request: ReviewSubmissionRequest,
        jwt: Jwt,
    ): ReviewResponse {
        val submission = submissionAttemptRepository.findOneById(submissionId)
            ?: throw NoSuchElementException(
                "попытка сдачи с id=$submissionId не найдена",
            )

        val assignment = submission.assignment
        val project = assignment.team.project
        val ssoSubject = jwtService.getSubject(jwt)
        val reviewer = userService.requireCurrentUser(jwt)

        teamService.checkCaptainOrManagerAccess(
            team = assignment.team,
            ssoSubject = ssoSubject,
        )

        projectService.checkActive(project)

        check(submission.submittedBy.id != reviewer.id) {
            "нельзя проверять собственную попытку сдачи"
        }

        check(
            submission.moderation.status != ContentModerationStatus.BLOCKED,
        ) {
            "нельзя проверить заблокированную попытку сдачи"
        }

        check(!reviewRepository.existsBySubmissionId(submissionId)) {
            "попытка сдачи уже проверена"
        }

        val comment = request.comment
            ?.trim()
            ?.takeIf { it.isNotEmpty() }

        if (request.decision == ReviewDecision.REVISION_REQUIRED) {
            check(comment != null) {
                "при отправке на доработку необходимо указать комментарий"
            }
        }

        val review = reviewRepository.saveAndFlush(
            Review(
                submission = submission,
                reviewer = reviewer,
                decision = request.decision,
                comment = comment,
            ),
        )

        publishReviewChanged(review)
        return review.toResponse()
    }

    @PreAuthorize("isAuthenticated()")
    @Transactional(readOnly = true)
    fun getById(
        id: UUID,
        jwt: Jwt,
    ): ReviewResponse {
        val review = requireById(id)

        submissionTransactionService.checkSubmissionVisible(
            submission = review.submission,
            jwt = jwt,
        )

        return review.toResponse()
    }

    @PreAuthorize("isAuthenticated()")
    @Transactional(readOnly = true)
    fun getBySubmissionId(
        submissionId: UUID,
        jwt: Jwt,
    ): ReviewResponse {
        val review = reviewRepository.findBySubmissionId(submissionId)
            ?: throw NoSuchElementException(
                "результат проверки для сдачи с id=$submissionId не найден",
            )

        submissionTransactionService.checkSubmissionVisible(
            submission = review.submission,
            jwt = jwt,
        )

        return review.toResponse()
    }

    @PreAuthorize("isAuthenticated()")
    @Transactional(readOnly = true)
    fun getCurrentUserReviews(
        projectId: UUID?,
        teamId: UUID?,
        decision: ReviewDecision?,
        pageable: Pageable,
        jwt: Jwt,
    ): Slice<ReviewSummaryResponse> =
        reviewRepository
            .findReviewedByCurrentUser(
                ssoSubject = jwtService.getSubject(jwt),
                projectId = projectId,
                projectFilterDisabled = projectId == null,
                teamId = teamId,
                teamFilterDisabled = teamId == null,
                decision = decision,
                decisionFilterDisabled = decision == null,
                pageable = pageable,
            )
            .map { it.toResponse() }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    fun updateModeration(
        id: UUID,
        request: UpdateContentModerationRequest,
        jwt: Jwt,
    ): ReviewResponse {
        val review = requireById(id)
        review.moderation.update(
            blocked = request.blocked,
            reason = request.reason,
            moderator = userService.requireCurrentUser(jwt),
        )

        publishReviewChanged(review)
        return review.toResponse()
    }

    @Transactional(readOnly = true)
    fun requireById(id: UUID): Review =
        reviewRepository.findOneById(id)
            ?: throw NoSuchElementException(
                "результат проверки с id=$id не найден",
            )

    private fun publishReviewChanged(review: Review) {
        val assignment = review.submission.assignment
        val assignmentId = requireNotNull(assignment.id)
        val teamId = requireNotNull(assignment.team.id)
        val projectId = requireNotNull(assignment.team.project.id)
        val reviewId = requireNotNull(review.id)
        val recipientIds = buildSet {
            add(requireNotNull(assignment.team.project.manager.id))
            addAll(teamMemberRepository.findUserIdsByTeamId(teamId))
        }

        realtimeEventPublisher.publish(
            type = RealtimeEventType.REVIEW_CHANGED,
            scope = RealtimeScope.ASSIGNMENT,
            scopeId = assignmentId,
            aggregateId = assignmentId,
            entityId = reviewId,
        )
        realtimeEventPublisher.publish(
            type = RealtimeEventType.REVIEW_CHANGED,
            scope = RealtimeScope.PROJECT,
            scopeId = projectId,
            aggregateId = teamId,
            entityId = reviewId,
        )
        realtimeEventPublisher.publishToUsers(
            type = RealtimeEventType.REVIEW_CHANGED,
            userIds = recipientIds,
            aggregateId = assignmentId,
            entityId = reviewId,
        )
    }
}
