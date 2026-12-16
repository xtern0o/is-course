import type { AssignmentSummary } from '../../entities/assignment/model/assignment'

export function dateKey(date: Date) {
  return [date.getFullYear(), date.getMonth(), date.getDate()].join('-')
}

export function startOfWeek(date: Date) {
  const day = new Date(date)
  day.setHours(0, 0, 0, 0)
  return addDays(day, -((day.getDay() + 6) % 7))
}

export function addDays(date: Date, count: number) {
  const day = new Date(date)
  day.setDate(day.getDate() + count)
  return day
}

interface AgendaEntry {
  assignment: AssignmentSummary
  deadline: Date | null
}

type AgendaSection = {
  title: string
  entries: AgendaEntry[]
}

export function groupAgenda(
  active: AssignmentSummary[],
  revisions: AssignmentSummary[],
  today: Date,
  week: Date,
  selectedDay: Date | null,
) {
  const assignments = new Map(
    [...active, ...revisions].map((assignment) => [assignment.id, assignment]),
  )
  const entries = [...assignments.values()]
    .map((assignment) => ({
      assignment,
      deadline: assignment.deadlineAt ? new Date(assignment.deadlineAt) : null,
    }))
    .sort(
      (left, right) =>
        (left.deadline?.getTime() ?? Infinity) -
        (right.deadline?.getTime() ?? Infinity),
    )

  if (selectedDay) {
    return {
      entries,
      groups: [
        {
          title: new Intl.DateTimeFormat('ru-RU', {
            day: 'numeric',
            month: 'long',
          }).format(selectedDay),
          entries: entries.filter(
            ({ deadline }) =>
              deadline && dateKey(deadline) === dateKey(selectedDay),
          ),
        },
      ],
    }
  }

  const nextWeek = addDays(week, 7)
  const currentWeek = dateKey(week) === dateKey(startOfWeek(today))
  const groups: AgendaSection[] = currentWeek
    ? [
        {
          title: 'Просрочено',
          entries: entries.filter(
            ({ deadline }) =>
              deadline &&
              deadline < today &&
              dateKey(deadline) !== dateKey(today),
          ),
        },
        {
          title: 'Сегодня',
          entries: entries.filter(
            ({ deadline }) => deadline && dateKey(deadline) === dateKey(today),
          ),
        },
        {
          title: 'На этой неделе',
          entries: entries.filter(
            ({ deadline }) =>
              deadline &&
              deadline > today &&
              deadline < nextWeek &&
              dateKey(deadline) !== dateKey(today),
          ),
        },
        {
          title: 'Позже',
          entries: entries.filter(
            ({ deadline }) => deadline && deadline >= nextWeek,
          ),
        },
        {
          title: 'Без срока',
          entries: entries.filter(({ deadline }) => deadline === null),
        },
      ]
    : [
        {
          title: 'На выбранной неделе',
          entries: entries.filter(
            ({ deadline }) =>
              deadline && deadline >= week && deadline < nextWeek,
          ),
        },
      ]

  return { entries, groups }
}
