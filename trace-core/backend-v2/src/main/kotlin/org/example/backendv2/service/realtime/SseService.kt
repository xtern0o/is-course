package org.example.backendv2.service.realtime

import org.example.backendv2.service.assignment.AssignmentService
import org.example.backendv2.service.project.ProjectService
import org.example.backendv2.service.user.UserService
import org.springframework.beans.factory.annotation.Value
import org.springframework.security.access.prepost.PreAuthorize
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.stereotype.Service
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter
import java.time.Duration
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.CopyOnWriteArrayList

@Service
class SseService(
    private val userService: UserService,
    private val projectService: ProjectService,
    private val assignmentService: AssignmentService,

    @Value("\${app.sse.timeout:4m}")
    private val timeout: Duration,
) {
    private val emitters = ConcurrentHashMap<SubscriptionKey, CopyOnWriteArrayList<SseEmitter>>()

    @PreAuthorize("isAuthenticated()")
    fun subscribeCurrentUser(jwt: Jwt): SseEmitter {
        val userId = requireNotNull(
            userService.requireCurrentUser(jwt).id,
        )

        return subscribe(
            scope = RealtimeScope.USER,
            scopeId = userId,
        )
    }

    @PreAuthorize("isAuthenticated()")
    fun subscribeProject(
        projectId: UUID,
        jwt: Jwt,
    ): SseEmitter {
        projectService.getById(projectId, jwt)

        return subscribe(
            scope = RealtimeScope.PROJECT,
            scopeId = projectId,
        )
    }

    @PreAuthorize("isAuthenticated()")
    fun subscribeAssignment(
        assignmentId: UUID,
        jwt: Jwt,
    ): SseEmitter {
        assignmentService.getById(assignmentId, jwt)

        return subscribe(
            scope = RealtimeScope.ASSIGNMENT,
            scopeId = assignmentId,
        )
    }

    fun publish(event: RealtimeEvent) {
        val key = SubscriptionKey(
            scope = event.scope,
            scopeId = event.scopeId,
        )

        emitters[key]?.forEach { emitter ->
            runCatching {
                emitter.send(
                    SseEmitter.event()
                        .name("changed")
                        .data(event),
                )
            }.onFailure {
                remove(key, emitter)
            }
        }
    }

    private fun subscribe(
        scope: RealtimeScope,
        scopeId: UUID,
    ): SseEmitter {
        val key = SubscriptionKey(
            scope = scope,
            scopeId = scopeId,
        )

        val emitter = SseEmitter(timeout.toMillis())
        val scopeEmitters = emitters.computeIfAbsent(key) {
            CopyOnWriteArrayList()
        }

        scopeEmitters.add(emitter)

        emitter.onCompletion {
            remove(key, emitter)
        }

        emitter.onTimeout {
            remove(key, emitter)
        }

        emitter.onError {
            remove(key, emitter)
        }

        runCatching {
            emitter.send(
                SseEmitter.event()
                    .name("connected")
                    .data("ok"),
            )
        }.onFailure { exception ->
            remove(key, emitter)
            emitter.completeWithError(exception)
        }

        return emitter
    }

    private fun remove(
        key: SubscriptionKey,
        emitter: SseEmitter,
    ) {
        val scopeEmitters = emitters[key] ?: return

        scopeEmitters.remove(emitter)

        if (scopeEmitters.isEmpty()) {
            emitters.remove(key, scopeEmitters)
        }
    }

    private data class SubscriptionKey(
        val scope: RealtimeScope,
        val scopeId: UUID,
    )
}