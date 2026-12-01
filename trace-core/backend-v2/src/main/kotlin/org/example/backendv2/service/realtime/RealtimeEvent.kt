package org.example.backendv2.service.realtime

import java.time.Instant
import java.util.UUID

data class RealtimeEvent(
    val type: RealtimeEventType,
    val scope: RealtimeScope,
    val scopeId: UUID,
    val aggregateId: UUID,
    val entityId: UUID? = null,
    val occurredAt: Instant = Instant.now(),
)