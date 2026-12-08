import { useSyncExternalStore } from 'react'
import type { RealtimeEvent, RealtimeEventType } from './realtime-event'

interface RealtimeSnapshot {
  sequence: number
  event: RealtimeEvent | null
}

let snapshot: RealtimeSnapshot = {
  sequence: 0,
  event: null,
}

const listeners = new Set<() => void>()

export function publishRealtimeEvent(event: RealtimeEvent) {
  snapshot = {
    sequence: snapshot.sequence + 1,
    event,
  }
  listeners.forEach((listener) => listener())
}

export function useRealtimeEvent(
  types: RealtimeEventType | readonly RealtimeEventType[],
  predicate?: (event: RealtimeEvent) => boolean,
) {
  const current = useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
  const acceptedTypes = Array.isArray(types) ? types : [types]

  if (
    !current.event ||
    !acceptedTypes.includes(current.event.type) ||
    (predicate && !predicate(current.event))
  ) {
    return 0
  }

  return current.sequence
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function getSnapshot() {
  return snapshot
}
