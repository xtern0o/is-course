package org.example.backendv2.entity

import org.example.backendv2.entity.enums.ContentModerationStatus
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import java.util.UUID

class ContentModerationTest {
    private val moderator = User(
        id = UUID.randomUUID(),
        ssoSubject = "admin-subject",
        username = "admin",
        displayName = "Administrator",
        email = "admin@example.com",
    )

    @Test
    fun `block stores normalized reason and moderator`() {
        val moderation = ContentModeration()

        moderation.update(
            blocked = true,
            reason = "  inappropriate content  ",
            moderator = moderator,
        )

        assertEquals(ContentModerationStatus.BLOCKED, moderation.status)
        assertEquals("inappropriate content", moderation.reason)
        assertEquals(moderator, moderation.moderatedBy)
        assertNotNull(moderation.moderatedAt)
    }

    @Test
    fun `unblock clears moderation details`() {
        val moderation = ContentModeration()
        moderation.update(
            blocked = true,
            reason = "reason",
            moderator = moderator,
        )

        moderation.update(
            blocked = false,
            reason = "ignored",
            moderator = moderator,
        )

        assertEquals(ContentModerationStatus.VISIBLE, moderation.status)
        assertNull(moderation.reason)
        assertNull(moderation.moderatedBy)
        assertNull(moderation.moderatedAt)
    }

    @Test
    fun `block requires non blank reason`() {
        val moderation = ContentModeration()

        assertThrows<IllegalArgumentException> {
            moderation.update(
                blocked = true,
                reason = " ",
                moderator = moderator,
            )
        }
    }
}
