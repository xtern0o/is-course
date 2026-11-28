package org.example.backendv2.service.submission

import org.springframework.core.io.Resource

/**
 * итог работы [SubmissionService]
 */
data class DownloadedAttachment(
    val resource: Resource,
    val originalName: String,
    val contentType: String,
    val sizeBytes: Long,
)