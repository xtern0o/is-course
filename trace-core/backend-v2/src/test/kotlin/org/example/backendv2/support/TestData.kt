package org.example.backendv2.support

import org.example.backendv2.entity.Assignment
import org.example.backendv2.entity.Project
import org.example.backendv2.entity.SubmissionAttempt
import org.example.backendv2.entity.Task
import org.example.backendv2.entity.TaskTemplate
import org.example.backendv2.entity.Team
import org.example.backendv2.entity.User
import org.example.backendv2.entity.enums.ProjectStatus
import org.example.backendv2.entity.enums.ProjectType
import org.example.backendv2.entity.enums.TaskExecutionMode
import org.example.backendv2.entity.enums.UserRole
import org.springframework.security.oauth2.jwt.Jwt
import java.time.Instant
import java.util.UUID

/**
 * Объекты, испольщуемые в тестировании
 */
object TestData {
    val NOW: Instant = Instant.parse("2026-12-19T12:00:00Z")

    fun user(
        id: UUID = UUID.randomUUID(),
        ssoSubject: String = "user-$id",
        username: String = "user",
        role: UserRole = UserRole.USER,
    ): User =
        User(
            id = id,
            ssoSubject = ssoSubject,
            username = username,
            displayName = username,
            email = "$username@example.com",
            role = role,
            createdAt = NOW,
        )

    fun project(
        id: UUID = UUID.randomUUID(),
        manager: User = user(username = "manager"),
        status: ProjectStatus = ProjectStatus.ACTIVE,
    ): Project =
        Project(
            id = id,
            name = "Учебный проект",
            description = "Описание проекта",
            goal = "Цель проекта",
            type = ProjectType.EDUCATIONAL,
            status = status,
            manager = manager,
            createdAt = NOW,
        )

    fun team(
        id: UUID = UUID.randomUUID(),
        project: Project = project(),
    ): Team =
        Team(
            id = id,
            project = project,
            name = "Команда",
            description = "Описание команды",
            recruitmentOpen = true,
            createdAt = NOW,
        )

    fun template(
        id: UUID = UUID.randomUUID(),
        createdBy: User = user(username = "template-author"),
    ): TaskTemplate =
        TaskTemplate(
            id = id,
            createdBy = createdBy,
            title = "Шаблон",
            description = "Описание шаблона",
            expectedResult = "Готовый результат",
            createdAt = NOW,
        )

    fun task(
        id: UUID = UUID.randomUUID(),
        project: Project = project(),
        template: TaskTemplate = template(createdBy = project.manager),
        createdBy: User = project.manager,
        deadlineAt: Instant? = null,
        executionMode: TaskExecutionMode = TaskExecutionMode.TEAM,
    ): Task =
        Task(
            id = id,
            project = project,
            template = template,
            createdBy = createdBy,
            title = "Задание",
            instructions = "Выполнить задание",
            deadlineAt = deadlineAt,
            executionMode = executionMode,
            createdAt = NOW,
        )

    fun assignment(
        id: UUID = UUID.randomUUID(),
        team: Team = team(),
        task: Task = task(project = team.project),
    ): Assignment =
        Assignment(
            id = id,
            team = team,
            task = task,
            assignedAt = NOW,
        )

    fun submission(
        id: UUID = UUID.randomUUID(),
        assignment: Assignment = assignment(),
        submittedBy: User = user(username = "student"),
        content: String = "Результат работы",
    ): SubmissionAttempt =
        SubmissionAttempt(
            id = id,
            assignment = assignment,
            submittedBy = submittedBy,
            attemptNumber = 1,
            content = content,
            submittedAt = NOW,
        )

    fun jwt(subject: String): Jwt =
        Jwt.withTokenValue("token")
            .header("alg", "none")
            .subject(subject)
            .build()
}