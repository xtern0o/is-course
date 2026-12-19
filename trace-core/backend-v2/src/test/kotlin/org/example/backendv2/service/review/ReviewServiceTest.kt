package org.example.backendv2.service.review

import org.example.backendv2.dto.review.request.ReviewSubmissionRequest
import org.example.backendv2.entity.enums.ReviewDecision
import org.example.backendv2.repository.ReviewRepository
import org.example.backendv2.repository.SubmissionAttemptRepository
import org.example.backendv2.repository.TeamMemberRepository
import org.example.backendv2.service.jwt.JwtService
import org.example.backendv2.service.project.ProjectService
import org.example.backendv2.service.realtime.RealtimeEventPublisher
import org.example.backendv2.service.submission.SubmissionTransactionService
import org.example.backendv2.service.team.TeamService
import org.example.backendv2.service.user.UserService
import org.example.backendv2.support.TestData
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.mockito.Mockito.mock
import org.mockito.Mockito.times
import org.mockito.Mockito.verify
import org.mockito.Mockito.verifyNoInteractions
import org.mockito.Mockito.verifyNoMoreInteractions
import org.mockito.Mockito.`when`

class ReviewServiceTest {
    private val reviewRepository = mock(ReviewRepository::class.java)
    private val submissionRepository = mock(SubmissionAttemptRepository::class.java)
    private val teamMemberRepository = mock(TeamMemberRepository::class.java)
    private val projectService = mock(ProjectService::class.java)
    private val teamService = mock(TeamService::class.java)
    private val userService = mock(UserService::class.java)
    private val jwtService = mock(JwtService::class.java)
    private val eventPublisher = mock(RealtimeEventPublisher::class.java)
    private val submissionTransactionService = mock(SubmissionTransactionService::class.java)

    private val service = ReviewService(
        reviewRepository = reviewRepository,
        submissionAttemptRepository = submissionRepository,
        teamMemberRepository = teamMemberRepository,
        projectService = projectService,
        teamService = teamService,
        userService = userService,
        jwtService = jwtService,
        realtimeEventPublisher = eventPublisher,
        submissionTransactionService = submissionTransactionService,
    )

    @Test
    fun `reviewer cannot review own submission`() {
        val author = TestData.user(
            ssoSubject = "author-subject",
            username = "author",
        )
        val project = TestData.project(manager = author)
        val team = TestData.team(project = project)
        val task = TestData.task(project = project)
        val assignment = TestData.assignment(team = team, task = task)
        val submission = TestData.submission(
            assignment = assignment,
            submittedBy = author,
        )
        val jwt = TestData.jwt(author.ssoSubject)

        `when`(submissionRepository.findOneById(requireNotNull(submission.id))).thenReturn(submission)
        `when`(jwtService.getSubject(jwt)).thenReturn(author.ssoSubject)
        `when`(userService.requireCurrentUser(jwt)).thenReturn(author)

        assertThrows<IllegalStateException> {
            service.review(
                submissionId = requireNotNull(submission.id),
                request = ReviewSubmissionRequest(ReviewDecision.ACCEPTED),
                jwt = jwt,
            )
        }

        // проверяем количество вызовов
        verify(submissionRepository, times(1)).findOneById(submission.id!!)

        verifyNoInteractions(reviewRepository)
    }
}