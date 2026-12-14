import { expect, it } from 'vitest'
import type { AssignmentSummary } from '../../entities/assignment/model/assignment'
import { addDays, groupAgenda, startOfWeek } from './agenda'

const today = new Date(2026, 11, 31, 12)
const monday = startOfWeek(today)

function assignment(id: string, deadline: Date | null): AssignmentSummary {
  return {
    id,
    taskTitle: id,
    taskId: id,
    projectId: 'project',
    projectName: 'ИС',
    teamId: 'team',
    teamName: 'Вектор',
    status: 'ASSIGNED',
    executionMode: 'TEAM',
    assignedAt: monday.toISOString(),
    completedAt: null,
    deadlineAt: deadline?.toISOString() ?? null,
  }
}

it('показывает просроченные задания, доработки и задания без срока один раз', () => {
  const active = [
    assignment('позже', addDays(monday, 7)),
    assignment('без срока', null),
    assignment('вчера', addDays(today, -1)),
    assignment('сегодня', today),
  ]
  const revision = { ...active[3], status: 'REVISION_REQUIRED' as const }
  const { groups } = groupAgenda(active, [revision], today, monday, null)
  const items = groups.flatMap((group) =>
    group.entries.map((entry) => entry.assignment),
  )
  expect(items.map((item) => item.id)).toEqual([
    'вчера',
    'сегодня',
    'позже',
    'без срока',
  ])
  expect(items[1].status).toBe('REVISION_REQUIRED')
})

it('учитывает локальную полночь и переход года при выборе дня и недели', () => {
  const next = new Date(2027, 0, 4)
  expect(addDays(monday, 7)).toEqual(next)
  const tasks = [
    assignment('воскресенье', new Date(+next - 1)),
    assignment('понедельник', next),
  ]
  for (const day of [null, next]) {
    const { groups } = groupAgenda(tasks, [], today, next, day)
    expect(
      groups.flatMap((group) =>
        group.entries.map((entry) => entry.assignment.id),
      ),
    ).toEqual(['понедельник'])
  }
})
