package org.example.backendv2.service.review

import org.example.backendv2.dto.review.request.ReviewSubmissionRequest
import org.example.backendv2.dto.review.response.ReviewResponse
import org.example.backendv2.dto.review.response.ReviewSummaryResponse
import org.example.backendv2.entity.Review
import org.example.backendv2.entity.enums.AssignmentStatus
import org.example.backendv2.entity.enums.ReviewDecision
import org.example.backendv2.entity.toResponse
import org.example.backendv2.repository.ReviewRepository
import org.example.backendv2.repository.SubmissionAttemptRepository
import org.example.backendv2.repository.projection.toResponse
import org.example.backendv2.service.jwt.JwtService
import org.example.backendv2.service.project.ProjectService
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
    private val projectService: ProjectService,
    private val teamService: TeamService,
    private val userService: UserService,
    private val jwtService: JwtService,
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

        /*
         * Такой же переход выполняет триггер в postgres
         * обновляем в persistence context, чтобы синкануть hibernate и бд
         */
        assignment.apply {
            status = when (request.decision) {
                ReviewDecision.ACCEPTED ->
                    AssignmentStatus.COMPLETED

                ReviewDecision.REVISION_REQUIRED ->
                    AssignmentStatus.REVISION_REQUIRED
            }

            completedAt = when (request.decision) {
                ReviewDecision.ACCEPTED ->
                    requireNotNull(review.reviewedAt)

                ReviewDecision.REVISION_REQUIRED ->
                    null
            }
        }

        return review.toResponse()
    }

    @PreAuthorize("isAuthenticated()")
    @Transactional(readOnly = true)
    fun getById(
        id: UUID,
        jwt: Jwt,
    ): ReviewResponse {
        val review = requireById(id)

        teamService.checkMemberOrManagerAccess(
            team = review.submission.assignment.team,
            ssoSubject = jwtService.getSubject(jwt),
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

        teamService.checkMemberOrManagerAccess(
            team = review.submission.assignment.team,
            ssoSubject = jwtService.getSubject(jwt),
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

    @Transactional(readOnly = true)
    fun requireById(id: UUID): Review =
        reviewRepository.findOneById(id)
            ?: throw NoSuchElementException(
                "результат проверки с id=$id не найден",
            )
}
