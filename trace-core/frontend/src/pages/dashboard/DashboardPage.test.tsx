// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import { DashboardPage } from './DashboardPage'

vi.mock('../../entities/assignment/api/useTeamAssignments', () => ({
  useCurrentUserAssignments: () => ({}),
}))

vi.mock('../../entities/project/api/useProjectCatalog', () => ({
  useCurrentUserProjects: () => ({}),
}))

vi.mock('../../entities/review/api/useSubmissionReviews', () => ({
  usePendingReviews: () => ({}),
  useSubmissionReviews: () => new Map(),
}))

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

it('переключает неделю в обе стороны и сбрасывает выбор отдельного дня', () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 9, 12))
  render(
    <MemoryRouter>
      <DashboardPage />
    </MemoryRouter>,
  )

  const calendar = within(
    screen.getByRole('region', { name: 'Календарь заданий' }),
  )
  const currentMonday = calendar.getByRole('button', {
    name: /понедельник, 7 декабря/,
  })
  expect(currentMonday.parentElement?.dataset.direction).toBeUndefined()
  fireEvent.click(currentMonday)
  expect(currentMonday.getAttribute('aria-pressed')).toBe('true')

  const next = calendar.getByRole('button', { name: 'Следующая неделя' })
  next.focus()
  fireEvent.click(next)
  const nextMonday = calendar.getByRole('button', {
    name: /понедельник, 14 декабря/,
  })
  expect(nextMonday.parentElement?.dataset.direction).toBe('next')
  expect(
    screen.queryByRole('button', { name: 'Показать неделю целиком' }),
  ).toBeNull()
  expect(document.activeElement).toBe(next)

  fireEvent.click(calendar.getByRole('button', { name: 'Предыдущая неделя' }))
  const returnedMonday = calendar.getByRole('button', {
    name: /понедельник, 7 декабря/,
  })
  expect(returnedMonday.parentElement?.dataset.direction).toBe('previous')
  expect(returnedMonday.getAttribute('aria-pressed')).toBe('false')
})
