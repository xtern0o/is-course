package org.example.backendv2.service.project

import org.example.backendv2.entity.enums.ProjectStatus
import org.example.backendv2.repository.ProjectRepository
import org.example.backendv2.repository.SubmissionAttachmentRepository
import org.example.backendv2.service.access.AccessPolicy
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

@Service
class ProjectDeletionTransactionService(
    private val projectRepository: ProjectRepository,
    private val attachmentRepository: SubmissionAttachmentRepository,
    private val accessPolicy: AccessPolicy,
) {
    @Transactional
    fun delete(
        id: UUID,
        jwt: Jwt,
    ): List<String> {
        val project = projectRepository.findDetailedById(id)
            ?: throw NoSuchElementException(
                "проект с id=$id не найден",
            )

        accessPolicy.checkCanActFor(
            ownerSsoSubject = project.manager.ssoSubject,
            jwt = jwt,
            message = "удалить проект может только его управляющий или администратор",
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
