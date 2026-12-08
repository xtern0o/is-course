package org.example.backendv2.repository.projection

import java.time.Instant
import java.util.UUID

interface AssignmentCompletionProjection {
    val assignmentId: UUID
    val totalMembers: Long
    val submittedMembers: Long
    val revisionRequiredMembers: Long
    val completedMembers: Long
    val lastCompletedAt: Instant?
}
