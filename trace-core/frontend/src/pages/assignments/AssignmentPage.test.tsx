// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import { AssignmentBreadcrumb, AssignmentPage } from './AssignmentPage'

const state = vi.hoisted(() => ({
  userId: 'student',
  instructions: 'Постройте схему.\n\nДобавьте пять таблиц.',
}))

vi.mock('../../entities/user/api/useCurrentUser', () => ({
  useCurrentUser: () => ({ data: { id: state.userId } }),
}))
vi.mock('../../entities/project/api/useProjectCatalog', () => ({
  useProject: () => ({
    data: {
      id: 'p',
      name: 'Проект',
      manager: { id: 'manager' },
      status: 'ACTIVE',
    },
  }),
}))
vi.mock('../../entities/team/api/useProjectTeams', () => ({
  useTeamMembers: () => ({
    data: state.userId === 'student' ? [{ id: 'student' }] : [],
  }),
}))
vi.mock('../../entities/assignment/api/useTeamAssignments', () => ({
  useAssignment: () => ({
    data: {
      id: 'a',
      team: { id: 'team', projectId: 'p', name: 'Команда' },
      task: { id: 'task', title: 'Схема', executionMode: 'TEAM' },
      instructions: state.instructions,
      assignedAt: '2026-12-01T12:00:00Z',
      status: 'ASSIGNED',
      parameterValues: [],
    },
  }),
}))
vi.mock('../../features/submission/ui/SubmissionForm', () => ({
  SubmissionForm: () => <div>Форма отправки</div>,
}))
vi.mock('../../features/submission/ui/SubmissionHistory', () => ({
  SubmissionHistory: () => null,
}))

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it.each(['student', 'manager', 'admin'])(
  'показывает условие назначения для %s',
  (userId) => {
    state.userId = userId
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    )
    render(
      <MemoryRouter>
        <AssignmentBreadcrumb />
        <AssignmentPage />
      </MemoryRouter>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Условие' }))
    expect(screen.getByText(/Постройте схему/).textContent).toBe(
      state.instructions,
    )
    expect(
      screen.getByRole('link', { name: 'Мои задания' }).getAttribute('href'),
    ).toBe('/assignments')
    const management = screen.queryByRole('link', { name: 'Открыть задание' })
    expect(management?.getAttribute('href')).toBe(
      userId === 'manager' ? '/projects/p/tasks/task' : undefined,
    )
    expect(Boolean(screen.queryByText('Форма отправки'))).toBe(
      userId === 'student',
    )
  },
)
