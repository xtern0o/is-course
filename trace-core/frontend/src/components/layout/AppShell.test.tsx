// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { expect, it, vi } from 'vitest'
import { ThemeProvider } from '../../app/providers/ThemeProvider'
import { AppShell } from './AppShell'

vi.mock('../../features/realtime/RealtimeSync', () => ({
  RealtimeSync: () => null,
}))
vi.mock('../../entities/user/api/useCurrentUser', () => ({
  useCurrentUser: () => ({}),
}))
vi.mock('../../entities/review/api/useSubmissionReviews', () => ({
  usePendingReviews: () => ({ data: { pages: [{ content: [] }] } }),
}))
vi.mock('../../entities/assignment/api/useTeamAssignments', () => ({
  useCurrentUserAssignments: () => ({ data: { pages: [{ content: [{}] }] } }),
}))

it('сохраняет тему после перезагрузки и черновик при переключении', () => {
  const router = createMemoryRouter([
    {
      path: '/',
      element: <AppShell />,
      children: [{ index: true, element: <textarea aria-label="Результат" /> }],
    },
  ])
  const app = (
    <ThemeProvider>
      <RouterProvider router={router} />
    </ThemeProvider>
  )
  localStorage.setItem('trace-theme', 'light')
  const view = render(app)
  fireEvent.change(screen.getByRole('textbox'), {
    target: { value: 'Черновик' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Включить тёмную тему' }))
  expect(document.documentElement.dataset.theme).toBe('dark')
  expect(screen.getByDisplayValue('Черновик')).toBeTruthy()
  view.unmount()
  const reloaded = render(app)
  fireEvent.click(screen.getByRole('button', { name: 'Включить светлую тему' }))
  expect(document.documentElement.dataset.theme).toBe('light')
  expect(localStorage.getItem('trace-theme')).toBe('light')
  reloaded.unmount()
  localStorage.clear()
})
