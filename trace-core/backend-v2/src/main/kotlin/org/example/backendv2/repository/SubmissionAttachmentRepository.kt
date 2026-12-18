package org.example.backendv2.repository

import org.example.backendv2.entity.SubmissionAttachment
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Query
import org.springframework.data.repository.query.Param
import org.springframework.stereotype.Repository
import java.util.UUID

@Repository
interface SubmissionAttachmentRepository : JpaRepository<SubmissionAttachment, UUID> {
    fun findAllBySubmissionIdOrderByUploadedAtAsc(submissionId: UUID, ): List<SubmissionAttachment>

    fun findByObjectKey(objectKey: String): SubmissionAttachment?

    fun findAllBySubmissionIdInOrderByUploadedAtAsc(
        submissionIds: Collection<UUID>,
    ): List<SubmissionAttachment>

    @Query(
        """
        select attachment.objectKey
        from SubmissionAttachment attachment
        where attachment.submission.assignment.task.project.id = :projectId
        """,
    )
    fun findObjectKeysByProjectId(
        @Param("projectId") projectId: UUID,
    ): List<String>
}
