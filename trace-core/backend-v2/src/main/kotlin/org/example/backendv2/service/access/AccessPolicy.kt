package org.example.backendv2.service.access

import org.example.backendv2.entity.enums.UserRole
import org.example.backendv2.service.jwt.JwtService
import org.springframework.security.access.AccessDeniedException
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.stereotype.Service

@Service
class AccessPolicy(
    private val jwtService: JwtService,
) {
    fun isAdmin(jwt: Jwt): Boolean =
        UserRole.ADMIN in jwtService.getUserRoles(jwt)

    fun canActFor(
        ownerSsoSubject: String,
        jwt: Jwt,
    ): Boolean =
        isAdmin(jwt) || ownerSsoSubject == jwtService.getSubject(jwt)

    fun checkCanActFor(
        ownerSsoSubject: String,
        jwt: Jwt,
        message: String,
    ) {
        if (!canActFor(ownerSsoSubject, jwt)) {
            throw AccessDeniedException(message)
        }
    }
}
