package org.example.backendv2.service.project

import org.example.backendv2.entity.enums.ProjectStatus
import org.example.backendv2.repository.ProjectRepository
import org.example.backendv2.repository.SubmissionAttachmentRepository
import org.springframework.security.access.AccessDeniedException
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

@Service
class ProjectDeletionTransactionService(
    private val projectRepository: ProjectRepository,
    private val attachmentRepository: SubmissionAttachmentRepository,
) {
    @Transactional
    fun delete(
        id: UUID,
        ssoSubject: String,
    ): List<String> {
        val project = projectRepository.findByIdAndManagerSsoSubject(
            id = id,
            ssoSubject = ssoSubject,
        ) ?: throw AccessDeniedException(
            "проект не найден или пользователь не является его управляющим",
        )

        check(project.status == ProjectStatus.ARCHIVED) {
            "удалить можно только архивированный проект"
        }

        val objectKeys = attachmentRepository.findObjectKeysByProjectId(id)

        projectRepository.delete(project)
        projectRepository.flush()

        return objectKeys
    }
}
