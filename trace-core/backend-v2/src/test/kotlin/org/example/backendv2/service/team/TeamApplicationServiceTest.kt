package org.example.backendv2.service.team

import org.example.backendv2.entity.TeamApplication
import org.example.backendv2.entity.enums.ApplicationStatus
import org.example.backendv2.entity.enums.TeamMemberRole
import org.example.backendv2.repository.TeamApplicationRepository
import org.example.backendv2.repository.TeamMemberRepository
import org.example.backendv2.service.jwt.JwtService
import org.example.backendv2.service.project.ProjectService
import org.example.backendv2.service.realtime.RealtimeEventPublisher
import org.example.backendv2.service.user.UserService
import org.example.backendv2.support.TestData
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.mockito.Mockito.mock
import org.mockito.Mockito.verify
import org.mockito.Mockito.verifyNoMoreInteractions
import org.mockito.Mockito.`when`
import java.util.UUID

class TeamApplicationServiceTest {
    private val applicationRepository = mock(TeamApplicationRepository::class.java)
    private val teamMemberRepository = mock(TeamMemberRepository::class.java)
    private val teamService = mock(TeamService::class.java)
    private val projectService = mock(ProjectService::class.java)
    private val userService = mock(UserService::class.java)
    private val jwtService = mock(JwtService::class.java)
    private val eventPublisher = mock(RealtimeEventPublisher::class.java)

    private val service = TeamApplicationService(
        teamApplicationRepository = applicationRepository,
        teamMemberRepository = teamMemberRepository,
        teamService = teamService,
        projectService = projectService,
        userService = userService,
        jwtService = jwtService,
        realtimeEventPublisher = eventPublisher,
    )

    @Test
    fun `applicant can withdraw pending application`() {
        val applicant = TestData.user(
            ssoSubject = "applicant-subject",
            username = "applicant",
        )
        val project = TestData.project()
        val team = TestData.team(project = project)

        val application = TeamApplication(
            id = UUID.randomUUID(),
            team = team,
            applicant = applicant,
            status = ApplicationStatus.PENDING,
            createdAt = TestData.NOW,
        )

        `when`(applicationRepository.findOneById(requireNotNull(application.id))).thenReturn(application)

        /*
         * для Mockito важен тот же экземпляр jwt поэтому создаем его отдельно
         */
        val jwt = TestData.jwt(applicant.ssoSubject)

        `when`(jwtService.getSubject(jwt)).thenReturn(applicant.ssoSubject)
        `when`(
            teamMemberRepository.findUserIdsByTeamIdAndMembershipRole(
                teamId = requireNotNull(team.id),
                membershipRole = TeamMemberRole.CAPTAIN,
            )
        ).thenReturn(emptyList())

        service.withdraw(
            id = requireNotNull(application.id),
            jwt = jwt,
        )

        // проверяем что был вызван delete у репозитория
        verify(applicationRepository).delete(application)
    }

    @Test
    fun `reviewed application cannot be withdrawn`() {
        val applicant = TestData.user(
            ssoSubject = "applicant-subject",
            username = "applicant",
        )
        val application = TeamApplication(
            id = UUID.randomUUID(),
            team = TestData.team(),
            applicant = applicant,
            status = ApplicationStatus.ACCEPTED,
            createdAt = TestData.NOW,
        )
        val jwt = TestData.jwt(applicant.ssoSubject)

        `when`(
            applicationRepository.findOneById(
                requireNotNull(application.id),
            ),
        ).thenReturn(application)

        `when`(jwtService.getSubject(jwt))
            .thenReturn(applicant.ssoSubject)

        assertThrows<IllegalStateException> {
            service.withdraw(
                id = requireNotNull(application.id),
                jwt = jwt,
            )
        }

        verify(applicationRepository).findOneById(requireNotNull(application.id),)
        verifyNoMoreInteractions(applicationRepository)
    }

    @Test
    fun `another user cannot withdraw application`() {
        val applicant = TestData.user(
            ssoSubject = "applicant-subject",
            username = "applicant",
        )
        val application = TeamApplication(
            id = UUID.randomUUID(),
            team = TestData.team(),
            applicant = applicant,
            createdAt = TestData.NOW,
        )

        `when`(
            applicationRepository.findOneById(
                requireNotNull(application.id),
            ),
        ).thenReturn(application)

        // "залогинены" под другим юзером, пытаемся отозвать чужую заявку
        val jwt = TestData.jwt("another-user")

        `when`(jwtService.getSubject(jwt)).thenReturn("another-user")

        assertThrows<IllegalStateException> {
            service.withdraw(
                id = requireNotNull(application.id),
                jwt = jwt,
            )
        }

        verify(applicationRepository).findOneById(
            requireNotNull(application.id),
        )
        verifyNoMoreInteractions(applicationRepository)
    }
}