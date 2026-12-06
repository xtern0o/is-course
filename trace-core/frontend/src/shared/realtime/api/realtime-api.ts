import { fetchEventSource } from '@microsoft/fetch-event-source'
import { getAccessToken } from '../../auth/keycloak'
import { env } from '../../config/env'
import type { RealtimeEvent } from '../model/realtime-event'

const RETRY_DELAY = 3_000

class FatalRealtimeError extends Error {}

export function subscribeRealtime(
  path: string,
  signal: AbortSignal,
  onEvent: (event: RealtimeEvent) => void,
) {
  return fetchEventSource(`${env.apiUrl}${path}`, {
    signal,
    openWhenHidden: false,
    fetch: async (input, init) => {
      const token = await getAccessToken()
      const headers = new Headers(init?.headers)

      if (token) headers.set('Authorization', `Bearer ${token}`)

      return window.fetch(input, {
        ...init,
        headers,
      })
    },
    async onopen(response) {
      if (response.status === 401) {
        await getAccessToken(true)
        throw new Error('SSE access token expired')
      }

      if (response.status === 403 || response.status === 404) {
        throw new FatalRealtimeError(
          `SSE subscription is not available: ${response.status}`,
        )
      }

      if (!response.ok) {
        throw new Error(`SSE connection failed: ${response.status}`)
      }

      const contentType = response.headers.get('content-type')
      if (!contentType?.startsWith('text/event-stream')) {
        throw new FatalRealtimeError('Unexpected SSE response type')
      }
    },
    onmessage(message) {
      if (message.event !== 'changed') return

      try {
        onEvent(JSON.parse(message.data) as RealtimeEvent)
      } catch {
        // Повреждённое событие не должно останавливать подписку
      }
    },
    onclose() {
      throw new Error('SSE connection closed')
    },
    onerror(error) {
      if (error instanceof FatalRealtimeError) throw error
      return RETRY_DELAY
    },
  })
}
