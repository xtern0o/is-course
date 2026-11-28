package org.example.backendv2.service.submission

/**
 * результат проверки доступа и чтения метаданных из бд
 */
data class AttachmentDownloadInfo(
    val objectKey: String,
    val originalName: String,
    val contentType: String,
    val sizeBytes: Long,
)
