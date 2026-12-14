// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import { getCurrentUserAssignments } from '../../entities/assignment/api/assignment-api'
import type { AssignmentSummary } from '../../entities/assignment/model/assignment'
import { MyAssignmentsPage } from './MyAssignmentsPage'

vi.mock('../../entities/assignment/api/assignment-api', () => ({
  getCurrentUserAssignments: vi.fn(),
  getCurrentUserAssignmentProjects: async () => [],
}))

const deadline = Date.parse('2026-12-10T12:00:00Z')
const assignment: AssignmentSummary = {
  id: 'assignment',
  projectId: 'project',
  projectName: 'Проект',
  teamId: 'team',
  teamName: 'Команда',
  taskId: 'task',
  taskTitle: 'Задание со сроком',
  executionMode: 'TEAM',
  status: 'ASSIGNED',
  deadlineAt: new Date(deadline).toISOString(),
  assignedAt: '2026-12-09T12:00:00Z',
  completedAt: null,
}

function openPage(url: string) {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  vi.mocked(getCurrentUserAssignments).mockImplementation(async (filters) => ({
    content:
      filters.deadline === 'overdue' && Date.now() < deadline
        ? []
        : [assignment],
    last: true,
    number: 0,
    size: 20,
    numberOfElements: 1,
    first: true,
    empty: false,
  }))

  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: 30_000, retry: false } },
  })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>
        <MyAssignmentsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return client
}

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('обновляет выборку при возврате к фильтру просрочки после дедлайна', async () => {
  const now = vi.spyOn(Date, 'now').mockReturnValue(deadline - 1_000)
  const client = openPage('/assignments?deadline=overdue')
  await screen.findByText('Ничего не найдено')

  const select = screen.getByRole('combobox', { name: 'Дедлайн' })
  fireEvent.change(select, { target: { value: 'all' } })
  await screen.findByText(assignment.taskTitle)
  now.mockReturnValue(deadline + 1_000)
  fireEvent.change(select, { target: { value: 'overdue' } })

  await screen.findByText(assignment.taskTitle)
  expect(screen.getByText(/^Просрочено/)).toBeTruthy()
  client.clear()
})

it('обновляет открытую выборку просрочки по мере наступления сроков', async () => {
  vi.useFakeTimers()
  vi.setSystemTime(deadline - 1_000)
  const client = openPage('/assignments?deadline=overdue')

  await act(() => vi.advanceTimersByTimeAsync(100))
  expect(screen.getByText('Ничего не найдено')).toBeTruthy()

  await act(() => vi.advanceTimersByTimeAsync(15_000))
  expect(screen.getByText(assignment.taskTitle)).toBeTruthy()
  client.clear()
})

it('переключает метку строки при наступлении срока без смены фильтра', async () => {
  vi.useFakeTimers()
  vi.setSystemTime(deadline - 1_000)
  const client = openPage('/assignments')

  await act(() => vi.advanceTimersByTimeAsync(100))
  expect(screen.getByText(/^До 10/)).toBeTruthy()

  await act(() => vi.advanceTimersByTimeAsync(900))
  expect(screen.getByText(/^Просрочено/)).toBeTruthy()
  client.clear()
})
