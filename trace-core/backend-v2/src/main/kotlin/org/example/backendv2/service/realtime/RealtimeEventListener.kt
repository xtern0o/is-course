package org.example.backendv2.service.realtime

import org.springframework.stereotype.Component
import org.springframework.transaction.event.TransactionPhase
import org.springframework.transaction.event.TransactionalEventListener

/**
 * Listener событий после коммита транзакции
 */
@Component
class RealtimeEventListener(
    private val sseService: SseService,
) {
    @TransactionalEventListener(
        phase = TransactionPhase.AFTER_COMMIT,
    )
    fun handle(event: RealtimeEvent) {
        sseService.publish(event)
    }
}