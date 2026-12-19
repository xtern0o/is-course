package org.example.backendv2.entity

import jakarta.persistence.Column
import jakarta.persistence.Embeddable
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.FetchType
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import org.example.backendv2.dto.moderation.response.ContentModerationResponse
import org.example.backendv2.entity.enums.ContentModerationStatus
import java.time.Instant

@Embeddable
class ContentModeration(
    @field:Enumerated(EnumType.STRING)
    @field:Column(
        name = "moderation_status",
        nullable = false,
        length = 20,
    )
    var status: ContentModerationStatus = ContentModerationStatus.VISIBLE,

    @field:Column(name = "moderation_reason", length = 1000)
    var reason: String? = null,

    @field:ManyToOne(fetch = FetchType.LAZY)
    @field:JoinColumn(name = "moderated_by")
    var moderatedBy: User? = null,

    @field:Column(name = "moderated_at")
    var moderatedAt: Instant? = null,
) {
    fun update(
        blocked: Boolean,
        reason: String?,
        moderator: User,
    ) {
        if (!blocked) {
            status = ContentModerationStatus.VISIBLE
            this.reason = null
            moderatedBy = null
            moderatedAt = null
            return
        }

        val normalizedReason = reason
            ?.trim()
            ?.takeIf(String::isNotEmpty)
            ?: throw IllegalArgumentException(
                "при блокировке необходимо указать причину",
            )

        status = ContentModerationStatus.BLOCKED
        this.reason = normalizedReason
        moderatedBy = moderator
        moderatedAt = Instant.now()
    }
}

fun ContentModeration.toResponse(): ContentModerationResponse =
    ContentModerationResponse(
        status = status,
        reason = reason,
        moderatedBy = moderatedBy?.toSummaryResponse(),
        moderatedAt = moderatedAt,
    )
