package org.example.backendv2.service.realtime

import org.springframework.context.ApplicationEventPublisher
import org.springframework.stereotype.Service
import java.util.UUID

/**
 * Сервис для публикации SSE-событий изменения ключевых сущностей
 */
@Service
class RealtimeEventPublisher(
    private val applicationEventPublisher: ApplicationEventPublisher,
) {
    fun publish(
        type: RealtimeEventType,
        scope: RealtimeScope,
        scopeId: UUID,
        aggregateId: UUID,
        entityId: UUID? = null,
    ) {
        applicationEventPublisher.publishEvent(
            RealtimeEvent(
                type = type,
                scope = scope,
                scopeId = scopeId,
                aggregateId = aggregateId,
                entityId = entityId,
            ),
        )
    }
}