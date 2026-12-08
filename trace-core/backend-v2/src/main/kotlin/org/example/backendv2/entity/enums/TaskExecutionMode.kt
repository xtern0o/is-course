package org.example.backendv2.entity.enums

/**
 * Режим выполнения задачи
 */
enum class TaskExecutionMode {
    /**
     * Назначается всей команде: все видят попытки всех участников
     */
    TEAM,

    /**
     * У каждого индивидуальная история попыток
     */
    INDIVIDUAL,
}
