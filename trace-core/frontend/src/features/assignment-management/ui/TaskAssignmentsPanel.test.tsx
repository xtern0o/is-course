// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { expect, it, vi } from 'vitest'
import {
  getTaskAssignments,
  upsertAssignment,
} from '../../../entities/assignment/api/assignment-api'
import type { Assignment } from '../../../entities/assignment/model/assignment'
import type { TaskParameter } from '../../../entities/task-template/model/task-template'
import { subscribeRealtime } from '../../../shared/realtime/api/realtime-api'
import { RealtimeSync } from '../../realtime/RealtimeSync'
import { TaskAssignmentsPanel } from './TaskAssignmentsPanel'

vi.mock('../../../entities/assignment/api/assignment-api', () => ({
  getTaskAssignments: vi.fn(),
  revokeAssignment: vi.fn(),
  upsertAssignment: vi.fn(),
}))
vi.mock('../../../entities/team/api/useProjectTeams', () => ({
  useProjectTeams: () => ({ data: { pages: [{ content: [team] }] } }),
}))
vi.mock('../../../entities/task-template/api/useTaskTemplates', () => ({
  useTaskTemplate: () => ({ data: { parameters } }),
}))
vi.mock('../../auth/model/useAuth', () => ({
  useAuth: () => ({ status: 'authenticated' }),
}))
vi.mock('../../../shared/realtime/api/realtime-api', () => ({
  subscribeRealtime: vi.fn(async () => {}),
}))

const projectId = '123e4567-e89b-12d3-a456-426614174000'
const timestamp = '2026-12-10T12:00:00Z'
const team = {
  id: 'team',
  projectId,
  name: 'Вектор',
  description: null,
  recruitmentOpen: true,
}
const parameters: TaskParameter[] = ['Вариант', 'Решение'].map((name, index) => ({
  id: String(index),
  name,
  description: null,
  dataType: 'TEXT',
  defaultValue: null,
  required: true,
}))

function assignment(values: string[]): Assignment {
  return {
    id: 'assignment',
    team,
    task: {
      id: 'task',
      projectId,
      templateId: 'template',
      title: 'Задание',
      deadlineAt: null,
      executionMode: 'TEAM',
      createdAt: timestamp,
    },
    status: 'ASSIGNED',
    completion: null,
    assignedAt: timestamp,
    completedAt: null,
    parameterValues: parameters.map((parameter, index) => ({
      parameter,
      value: values[index],
    })),
  }
}

it('применяет событие к сохранённым полям и отправляет черновик с актуальными значениями', async () => {
  let saved = assignment(['А-17', 'Исходный ответ'])
  vi.mocked(getTaskAssignments).mockImplementation(async () => ({
    content: [saved],
    number: 0,
    size: 100,
    numberOfElements: 1,
    first: true,
    last: true,
    empty: false,
  }))
  vi.mocked(upsertAssignment).mockImplementation(async (_team, _task, payload) => {
    saved = assignment(payload.parameterValues.map(({ value }) => value))
    return saved
  })
  const client = new QueryClient()
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/projects/${projectId}/tasks/task`]}>
        <RealtimeSync />
        <TaskAssignmentsPanel editable projectId={projectId} taskId="task" templateId="template" />
      </MemoryRouter>
    </QueryClientProvider>,
  )

  const variant = await screen.findByRole<HTMLInputElement>('textbox', { name: /Вариант/ })
  const answer = screen.getByRole<HTMLInputElement>('textbox', { name: /Решение/ })
  expect(variant.value).toBe('А-17')
  fireEvent.change(answer, { target: { value: '  Мой черновик  ' } })

  saved = assignment(['А-18', 'Ответ из второй вкладки'])
  const onProjectEvent = vi.mocked(subscribeRealtime).mock.calls.find(
    ([path]) => path === `/api/events/projects/${projectId}`,
  )?.[2]
  expect(onProjectEvent).toBeDefined()
  onProjectEvent?.({
    type: 'ASSIGNMENT_CHANGED',
    scope: 'PROJECT',
    scopeId: projectId,
    aggregateId: 'team',
    entityId: 'assignment',
    occurredAt: timestamp,
  })
  await waitFor(() => expect(variant.value).toBe('А-18'))
  expect(answer.value).toBe('  Мой черновик  ')

  fireEvent.click(screen.getByRole('button', { name: 'Сохранить параметры' }))
  await waitFor(() => expect(answer.value).toBe('Мой черновик'))
  expect(upsertAssignment).toHaveBeenCalledWith('team', 'task', {
    parameterValues: [
      { parameterId: '0', value: 'А-18' },
      { parameterId: '1', value: 'Мой черновик' },
    ],
  })
  view.unmount()
  client.clear()
})
