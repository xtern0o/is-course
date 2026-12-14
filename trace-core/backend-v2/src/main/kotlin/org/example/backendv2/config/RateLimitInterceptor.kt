package org.example.backendv2.config

import io.github.bucket4j.Bucket
import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletResponse
import org.example.backendv2.exception.RateLimitExceededException
import org.springframework.beans.factory.annotation.Value
import org.springframework.security.core.context.SecurityContextHolder
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.stereotype.Component
import org.springframework.web.servlet.HandlerInterceptor
import java.time.Duration
import java.util.concurrent.ConcurrentHashMap

/**
 * Ограничивает количество API-запросов для каждого пользователя
 */
@Component
class RateLimitInterceptor(
    @Value("\${app.rate-limit.requests-per-minute}")
    private val requestsPerMinute: Long,
) : HandlerInterceptor {

    private val buckets = ConcurrentHashMap<String, Bucket>()

    override fun preHandle(
        request: HttpServletRequest,
        response: HttpServletResponse,
        handler: Any,
    ): Boolean {
        if (request.method == "OPTIONS") return true

        val jwt = SecurityContextHolder.getContext()
            .authentication
            ?.principal as? Jwt

        val key = jwt?.subject ?: request.remoteAddr

        val bucket = buckets.computeIfAbsent(key) {
            createBucket()
        }

        if (!bucket.tryConsume(1)) {
            throw RateLimitExceededException()
        }

        return true
    }

    private fun createBucket(): Bucket =
        Bucket.builder()
            .addLimit { limit ->
                limit
                    .capacity(requestsPerMinute)
                    .refillGreedy(
                        requestsPerMinute,
                        Duration.ofMinutes(1),
                    )
            }
            .build()
}
