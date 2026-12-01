package org.example.backendv2.service.user

import org.example.backendv2.dto.user.response.UserResponse
import org.example.backendv2.dto.user.response.UserSummaryResponse
import org.example.backendv2.entity.User
import org.example.backendv2.entity.enums.UserRole
import org.example.backendv2.entity.toResponse
import org.example.backendv2.repository.UserRepository
import org.example.backendv2.repository.projection.toResponse
import org.example.backendv2.service.jwt.JwtService
import org.springframework.data.domain.Pageable
import org.springframework.data.domain.Slice
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.util.Locale
import java.util.UUID

@Service
class UserService(
    private val userRepository: UserRepository,
    private val jwtService: JwtService,
) {
    /**
     * Возвращает бизнес-данные пользователя
     */
    @Transactional
    fun getCurrentUser(jwt: Jwt): UserResponse =
        synchronize(jwt).toResponse()

    /**
     * Используется другими сервисам, которым нужна entity
     */
    @Transactional
    fun requireCurrentUser(jwt: Jwt): User =
        synchronize(jwt)

    /**
     * Получить полную бизнес-информацию о пользователе
     */
    @Transactional(readOnly = true)
    fun getById(id: UUID): UserResponse =
        requireById(id).toResponse()

    /**
     * Потребовать наличие пользователя по id
     */
    @Transactional(readOnly = true)
    fun requireById(id: UUID): User =
        userRepository.findById(id)
            .orElseThrow {
                NoSuchElementException("пользователь с id=$id не найден")
            }

    /**
     * Получение общей информации по нескольким пользователям
     *
     * Использется проекция, так как в дальнейшем при разрастании могут понадобиться далеко не все поля
     */
    @Transactional(readOnly = true)
    fun getByIds(ids: Set<UUID>): List<UserSummaryResponse> {
        if (ids.isEmpty()) return emptyList()
        return userRepository.findAllProjectedByIdIn(ids).map { it.toResponse() }
    }

    @PreAuthorize("hasAnyRole('TEACHER', 'ADMIN')")
    @Transactional(readOnly = true)
    fun search(query: String?, pageable: Pageable): Slice<UserSummaryResponse> {
        val normalizedQuery = query
            ?.trim()
            ?.takeIf { it.isNotEmpty() }

        val users = if (normalizedQuery == null) {
            userRepository.findAllSummaries(pageable)
        } else {
            userRepository.searchSummaries(normalizedQuery, pageable)
        }

        return users.map { it.toResponse() }
    }

    private fun synchronize(jwt: Jwt): User {
        val claims = jwtService.getUserClaims(jwt)

        val user = userRepository.findBySsoSubject(claims.subject)
            ?: return userRepository.saveAndFlush(
                User(
                    ssoSubject = claims.subject,
                    username = claims.username,
                    displayName = claims.displayName,
                    email = claims.email,
                    role = claims.role,
                ),
            )

        return user.apply {
            username = claims.username
            displayName = claims.displayName
            email = claims.email
            role = claims.role
        }
    }
}