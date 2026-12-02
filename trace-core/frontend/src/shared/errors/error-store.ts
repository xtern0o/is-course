export interface AppError {
  id: number
  title: string
  description: string
}

interface AppErrorInput {
  title: string
  description: string
}

type Listener = () => void

const listeners = new Set<Listener>()
const timers = new Map<number, ReturnType<typeof setTimeout>>()

let errors: AppError[] = []
let nextId = 0
let lastSignature = ''
let lastShownAt = 0

function emit() {
  listeners.forEach((listener) => listener())
}

export function getErrors(): AppError[] {
  return errors
}

export function subscribeToErrors(listener: Listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function showError(input: AppErrorInput) {
  const signature = `${input.title}:${input.description}`
  const now = Date.now()

  if (signature === lastSignature && now - lastShownAt < 1_500) return

  lastSignature = signature
  lastShownAt = now

  const error: AppError = {
    id: ++nextId,
    title: input.title,
    description: input.description,
  }

  errors = [error, ...errors].slice(0, 4)
  emit()

  timers.set(
    error.id,
    setTimeout(() => closeError(error.id), 9_000),
  )
}

export function closeError(id: number) {
  const timer = timers.get(id)
  if (timer) clearTimeout(timer)
  timers.delete(id)

  const nextErrors = errors.filter((error) => error.id !== id)
  if (nextErrors.length === errors.length) return

  errors = nextErrors
  emit()
}

export function clearErrors() {
  timers.forEach(clearTimeout)
  timers.clear()
  errors = []
  emit()
}
