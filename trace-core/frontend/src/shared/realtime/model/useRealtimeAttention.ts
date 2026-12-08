import { useEffect, useState } from 'react'

export function useRealtimeAttention(signal: number, duration = 900) {
  const [active, setActive] = useState(false)

  useEffect(() => {
    if (!signal) return

    let activateFrame = 0
    const resetFrame = window.requestAnimationFrame(() => {
      setActive(false)
      activateFrame = window.requestAnimationFrame(() => setActive(true))
    })
    const timeout = window.setTimeout(() => setActive(false), duration)

    return () => {
      window.cancelAnimationFrame(resetFrame)
      window.cancelAnimationFrame(activateFrame)
      window.clearTimeout(timeout)
    }
  }, [duration, signal])

  return active
}
