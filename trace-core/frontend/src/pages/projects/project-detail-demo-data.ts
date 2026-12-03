import type {
  Project,
  ProjectMilestone,
  ProjectProgress,
  ProjectSummary,
} from '../../entities/project/model/project'
import type { TaskSummary } from '../../entities/task/model/task'
import type { TeamSummary } from '../../entities/team/model/team'
import {
  managedProjectDemoData,
  participatingProjectDemoData,
  projectDemoData,
} from './project-demo-data'

export interface ProjectDetailDemoData {
  project: Project
  progress: ProjectProgress
  teams: TeamSummary[]
  tasks: TaskSummary[]
}

const summaries = [
  ...projectDemoData,
  ...participatingProjectDemoData,
  ...managedProjectDemoData,
]

const createdTeams = new Map<string, TeamSummary[]>()

export function createProjectDemoTeam(
  projectId: string,
  values: Pick<TeamSummary, 'name' | 'description'>,
) {
  const team: TeamSummary = {
    id: `${projectId}-team-${Date.now()}`,
    projectId,
    recruitmentOpen: false,
    ...values,
  }
  createdTeams.set(projectId, [...(createdTeams.get(projectId) ?? []), team])
  return team
}

export function getProjectDetailDemoData(
  projectId: string,
): ProjectDetailDemoData | undefined {
  const summary = summaries.find((project) => project.id === projectId)
  if (!summary) return undefined

  const milestones = createMilestones(summary)
  const completedCount = milestones.filter(
    (milestone) => milestone.completed,
  ).length

  return {
    project: {
      ...summary,
      goal:
        summary.type === 'EDUCATIONAL'
          ? 'Довести команды от исследования задачи до рабочего результата и итоговой защиты'
          : 'Запустить полезный сервис, проверить его на реальных сценариях и подготовить к развитию',
      manager: {
        id: '00000000-0000-0000-0000-000000009001',
        username: 'a.smirnova',
        displayName: 'Анна Смирнова',
        role: 'TEACHER',
      },
      completedAt:
        summary.status === 'COMPLETED' ? '2026-11-26T16:30:00Z' : null,
    },
    progress: {
      completedCount,
      totalCount: milestones.length,
      progressPercent: Math.round((completedCount / milestones.length) * 100),
      currentMilestone:
        milestones.find((milestone) => !milestone.completed) ?? null,
      milestones,
    },
    teams: [
      ...createTeams(summary.id),
      ...(createdTeams.get(summary.id) ?? []),
    ],
    tasks: createTasks(summary.id),
  }
}

function createMilestones(project: ProjectSummary): ProjectMilestone[] {
  const stages = [
    {
      title: 'Исследование и постановка задачи',
      description:
        'Собрать требования, определить пользователей и зафиксировать границы решения',
      completed: true,
      completedAt: '2026-11-05T12:00:00Z',
    },
    {
      title: 'Проектирование',
      description:
        'Подготовить архитектуру, пользовательские сценарии и план реализации',
      completed: true,
      completedAt: '2026-11-16T15:20:00Z',
    },
    {
      title: 'Рабочий прототип',
      description:
        'Реализовать основной сценарий и собрать обратную связь от первых пользователей',
      completed: false,
      completedAt: null,
    },
    {
      title: 'Тестирование и запуск',
      description:
        'Устранить критичные замечания, подготовить документацию и показать результат',
      completed: false,
      completedAt: null,
    },
  ]

  return stages.map((stage, index) => ({
    id: `${project.id}-milestone-${index + 1}`,
    projectId: project.id,
    position: index,
    createdAt: '2026-10-26T09:00:00Z',
    ...stage,
  }))
}

function createTeams(projectId: string): TeamSummary[] {
  return [
    {
      id: `${projectId}-team-1`,
      projectId,
      name: 'Core',
      description: 'Архитектура, backend и интеграции проекта',
      recruitmentOpen: false,
    },
    {
      id: `${projectId}-team-2`,
      projectId,
      name: 'Interface',
      description: 'Пользовательские сценарии и интерфейс продукта',
      recruitmentOpen: true,
    },
    {
      id: `${projectId}-team-3`,
      projectId,
      name: 'Research',
      description: 'Исследования, метрики и проверка гипотез',
      recruitmentOpen: true,
    },
  ]
}

function createTasks(projectId: string): TaskSummary[] {
  return [
    {
      id: `${projectId}-task-1`,
      projectId,
      templateId: 'demo-template-1',
      title: 'Подготовить интерактивный прототип',
      deadlineAt: '2026-12-08T20:00:00Z',
      createdAt: '2026-11-28T10:00:00Z',
    },
    {
      id: `${projectId}-task-2`,
      projectId,
      templateId: 'demo-template-2',
      title: 'Провести пользовательское тестирование',
      deadlineAt: '2026-12-14T20:00:00Z',
      createdAt: '2026-11-25T12:30:00Z',
    },
    {
      id: `${projectId}-task-3`,
      projectId,
      templateId: 'demo-template-3',
      title: 'Обновить техническую документацию',
      deadlineAt: null,
      createdAt: '2026-11-21T09:15:00Z',
    },
  ]
}
