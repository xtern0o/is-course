package org.example.backendv2.service.access

import org.example.backendv2.service.jwt.JwtService
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import org.springframework.security.access.AccessDeniedException
import org.springframework.security.oauth2.jwt.Jwt

class AccessPolicyTest {
    private val accessPolicy = AccessPolicy(JwtService())

    @Test
    fun `owner can act for own resource`() {
        val jwt = jwt(subject = "owner", roles = listOf("USER"))

        assertTrue(accessPolicy.canActFor("owner", jwt))
    }

    @Test
    fun `admin can act for another user resource`() {
        val jwt = jwt(subject = "admin", roles = listOf("USER", "ADMIN"))

        assertTrue(accessPolicy.canActFor("owner", jwt))
    }

    @Test
    fun `regular user cannot act for another user resource`() {
        val jwt = jwt(subject = "another-user", roles = listOf("USER"))

        assertFalse(accessPolicy.canActFor("owner", jwt))
        assertThrows<AccessDeniedException> {
            accessPolicy.checkCanActFor(
                ownerSsoSubject = "owner",
                jwt = jwt,
                message = "нет доступа",
            )
        }
    }

    @Test
    fun `admin is not owner of another user resource`() {
        val jwt = jwt(subject = "admin", roles = listOf("USER", "ADMIN"))

        assertFalse(accessPolicy.isOwner("owner", jwt))
        assertThrows<AccessDeniedException> {
            accessPolicy.checkOwner(
                ownerSsoSubject = "owner",
                jwt = jwt,
                message = "нет доступа",
            )
        }
    }

    private fun jwt(
        subject: String,
        roles: List<String>,
    ): Jwt =
        Jwt.withTokenValue("token")
            .header("alg", "none")
            .subject(subject)
            .claim("realm_access", mapOf("roles" to roles))
            .build()
}
