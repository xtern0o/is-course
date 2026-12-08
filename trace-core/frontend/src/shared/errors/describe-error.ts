import axios from 'axios'
import { showError } from './error-store'

interface ProblemDetail {
  title?: unknown
  detail?: unknown
}

const statusTitles: Record<number, string> = {
  400: 'Запрос не прошёл',
  401: 'Сессия закончилась',
  403: 'Недостаточно прав',
  404: 'Ничего не найдено',
  409: 'Конфликт изменений',
  413: 'Файл слишком большой',
  422: 'Данные не прошли проверку',
  429: 'Слишком много запросов',
  500: 'Ошибка сервера',
  502: 'Backend временно недоступен',
  503: 'Сервис временно недоступен',
}

export interface ErrorDescription {
  title: string
  description: string
}

export function describeError(error: unknown): ErrorDescription {
  if (axios.isAxiosError(error)) {
    if (!error.response) {
      return {
        title: 'Backend не отвечает',
        description: 'Проверьте соединение и попробуйте ещё раз',
      }
    }

    const status = error.response.status
    const problem = isProblemDetail(error.response.data)
      ? error.response.data
      : undefined

    return {
      title: statusTitles[status] ?? `Ошибка ${status}`,
      description:
        stringValue(problem?.detail) ??
        stringValue(problem?.title) ??
        'Сервер не сообщил подробности ошибки',
    }
  }

  if (error instanceof Error && error.message.trim()) {
    return {
      title: 'Что-то пошло не по плану',
      description: error.message,
    }
  }

  return {
    title: 'Что-то пошло не по плану',
    description: 'Неизвестная ошибка. Попробуйте ещё раз',
  }
}

export function showApiError(error: unknown) {
  showError(describeError(error))
}

function isProblemDetail(value: unknown): value is ProblemDetail {
  return typeof value === 'object' && value !== null
}

function stringValue(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value : undefined
}
