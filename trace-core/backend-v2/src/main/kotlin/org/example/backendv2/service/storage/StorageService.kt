package org.example.backendv2.service.storage

import io.awspring.cloud.s3.ObjectMetadata
import io.awspring.cloud.s3.S3Template
import org.springframework.beans.factory.annotation.Value
import org.springframework.core.io.Resource
import org.springframework.stereotype.Service
import org.springframework.web.multipart.MultipartFile

@Service
class StorageService(
    private val s3Template: S3Template,

    @Value("\${app.s3.attachments-bucket}")
    private val attachmentsBucket: String,
) {
    private companion object {
        const val DEFAULT_FILE_NAME = "file"
        const val DEFAULT_CONTENT_TYPE = "application/octet-stream"
    }

    fun upload(
        objectKey: String,
        file: MultipartFile,
    ): StoredObject {
        require(objectKey.isNotBlank()) {
            "ключ объекта не может быть пустым"
        }
        require(!file.isEmpty) {
            "нельзя загрузить пустой файл"
        }

        val originalName = file.originalFilename
            ?.substringAfterLast('/')
            ?.substringAfterLast('\\')
            ?.takeIf(String::isNotBlank)
            ?: DEFAULT_FILE_NAME

        val contentType = file.contentType
            ?.takeIf(String::isNotBlank)
            ?: DEFAULT_CONTENT_TYPE

        val metadata = ObjectMetadata.builder()
            .contentLength(file.size)
            .contentType(contentType)
            .build()

        file.inputStream.use { inputStream ->
            s3Template.upload(
                attachmentsBucket,
                objectKey,
                inputStream,
                metadata,
            )
        }

        return StoredObject(
            objectKey = objectKey,
            originalName = originalName,
            contentType = contentType,
            sizeBytes = file.size,
        )
    }

    fun download(objectKey: String): Resource =
        s3Template.download(
            attachmentsBucket,
            objectKey,
        )

    fun exists(objectKey: String): Boolean =
        s3Template.objectExists(
            attachmentsBucket,
            objectKey,
        )

    fun delete(objectKey: String) {
        s3Template.deleteObject(
            attachmentsBucket,
            objectKey,
        )
    }
}