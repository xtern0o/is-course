package org.example.backendv2.entity

import org.example.backendv2.entity.enums.ApplicationStatus
import org.example.backendv2.entity.enums.ContentModerationStatus
import org.example.backendv2.entity.enums.ReviewDecision
import org.example.backendv2.entity.enums.TeamMemberRole
import org.example.backendv2.entity.enums.TeamMembershipEventType
import org.example.backendv2.support.TestData
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.util.UUID

class EntityMappingTest {
    @Test
    fun `project team and application are mapped correctly`() {
        val manager = TestData.user(username = "manager")
        val applicant = TestData.user(username = "applicant")
        val project = TestData.project(manager = manager)
        val team = TestData.team(project = project)

        val milestone = ProjectMilestone(
            id = UUID.randomUUID(),
            project = project,
            title = "Первый этап",
            position = 0,
            createdAt = TestData.NOW,
        )

        val member = TeamMember(
            id = UUID.randomUUID(),
            team = team,
            user = applicant,
            membershipRole = TeamMemberRole.CAPTAIN,
            joinedAt = TestData.NOW,
        )

        val application = TeamApplication(
            id = UUID.randomUUID(),
            team = team,
            applicant = applicant,
            message = "Хочу в команду",
            createdAt = TestData.NOW,
        )

        val membershipEvent = TeamMembershipEvent(
            id = UUID.randomUUID(),
            team = team,
            user = applicant,
            performedBy = manager,
            eventType = TeamMembershipEventType.KICKED,
            reason = "Нарушение правил",
            createdAt = TestData.NOW,
        )

        assertEquals(project.id, project.toResponse().id)
        assertEquals(project.id, team.toResponse().projectId)
        assertEquals(project.id, milestone.toResponse().projectId)
        assertEquals(TeamMemberRole.CAPTAIN, member.toResponse().membershipRole)
        assertEquals(ApplicationStatus.PENDING, application.toResponse().status)
        assertEquals(TeamMembershipEventType.KICKED, membershipEvent.eventType)
        assertEquals("Нарушение правил", membershipEvent.reason)
    }

    @Test
    fun `submission is marked as late after deadline`() {
        val project = TestData.project()
        val task = TestData.task(
            project = project,
            deadlineAt = TestData.NOW.minusSeconds(60),
        )
        val team = TestData.team(project = project)
        val assignment = TestData.assignment(team = team, task = task)
        val submission = TestData.submission(assignment = assignment)

        val attachment = SubmissionAttachment(
            id = UUID.randomUUID(),
            submission = submission,
            objectKey = "submissions/file.txt",
            originalName = "file.txt",
            mimeType = "text/plain",
            sizeBytes = 100,
            uploadedAt = TestData.NOW,
        )

        val response = submission.toResponse(listOf(attachment))

        assertTrue(response.late)
        assertEquals("Результат работы", response.content)
        assertEquals("file.txt", response.attachments.single().originalName)
    }

    @Test
    fun `blocked submission review and discussion hide their content`() {
        val moderator = TestData.user(username = "admin")
        val assignment = TestData.assignment()
        val submission = TestData.submission(assignment = assignment)

        val attachment = SubmissionAttachment(
            id = UUID.randomUUID(),
            submission = submission,
            objectKey = "submissions/file.txt",
            originalName = "file.txt",
            mimeType = "text/plain",
            sizeBytes = 100,
            uploadedAt = TestData.NOW,
        )

        submission.moderation.update(
            blocked = true,
            reason = "Нарушение правил",
            moderator = moderator,
        )

        val review = Review(
            id = UUID.randomUUID(),
            submission = submission,
            reviewer = moderator,
            decision = ReviewDecision.REVISION_REQUIRED,
            comment = "Скрытый комментарий",
            reviewedAt = TestData.NOW,
        )

        review.moderation.update(
            blocked = true,
            reason = "Нарушение правил",
            moderator = moderator,
        )

        val message = DiscussionMessage(
            id = UUID.randomUUID(),
            assignment = assignment,
            author = moderator,
            submission = submission,
            content = "Скрытое сообщение",
            createdAt = TestData.NOW,
        )

        message.moderation.update(
            blocked = true,
            reason = "Нарушение правил",
            moderator = moderator,
        )

        val submissionResponse = submission.toResponse(listOf(attachment))
        val reviewResponse = review.toResponse()
        val messageResponse = message.toResponse()

        assertEquals(ContentModerationStatus.BLOCKED, submissionResponse.moderation.status)
        assertNull(submissionResponse.content)
        assertTrue(submissionResponse.attachments.isEmpty())
        assertNull(reviewResponse.comment)
        assertNull(messageResponse.content)
    }
}