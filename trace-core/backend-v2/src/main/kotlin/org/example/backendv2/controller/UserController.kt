package org.example.backendv2.controller

import org.example.backendv2.dto.user.response.UserResponse
import org.example.backendv2.dto.user.response.UserSummaryResponse
import org.example.backendv2.service.user.UserService
import org.springframework.data.domain.Pageable
import org.springframework.data.domain.Slice
import org.springframework.data.web.PageableDefault
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import java.util.UUID

@RestController
@RequestMapping("/api/users")
class UserController(
    private val userService: UserService,
) {
    /**
     * Получить профиль текущего пользователя
     */
    @GetMapping("/me")
    fun getCurrentUser(
        @AuthenticationPrincipal jwt: Jwt,
    ): UserResponse =
        userService.getCurrentUser(jwt)

    /**
     * Получить профиль пользователя по id
     */
    @GetMapping("/{id}")
    fun getById(
        @PathVariable id: UUID,
    ): UserResponse =
        userService.getById(id)

    /**
     * Найти пользователей по username или отображаемому имени
     */
    @GetMapping
    fun search(
        @RequestParam(required = false)
        query: String?,

        @PageableDefault(size = 20)
        pageable: Pageable,
    ): Slice<UserSummaryResponse> =
        userService.search(
            query = query,
            pageable = pageable,
        )
}