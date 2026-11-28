package org.example.backendv2.dto.submission.response

import java.time.Instant
import java.util.UUID

data class SubmissionAttachmentResponse(
    val id: UUID,
    val originalName: String,
    val contentType: String,
    val sizeBytes: Long,
    val uploadedAt: Instant,
)