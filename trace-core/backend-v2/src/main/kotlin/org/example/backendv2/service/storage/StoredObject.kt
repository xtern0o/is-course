package org.example.backendv2.service.storage

data class StoredObject(
    val objectKey: String,
    val originalName: String,
    val contentType: String,
    val sizeBytes: Long
)