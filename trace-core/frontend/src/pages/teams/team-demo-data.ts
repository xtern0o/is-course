import type { Assignment } from '../../entities/assignment/model/assignment'
import type { Project } from '../../entities/project/model/project'
import type { Team, TeamSummary } from '../../entities/team/model/team'
import type { UserSummary } from '../../entities/user/model/user'
import { getProjectDetailDemoData } from '../projects/project-detail-demo-data'

export interface TeamDetailDemoData {
  project: Project
  team: Team
  projectTeams: TeamSummary[]
  members: UserSummary[]
  assignments: Assignment[]
}

const members: UserSummary[] = [
  {
    id: '00000000-0000-0000-0000-000000008001',
    username: 'm.orlova',
    displayName: 'Мария Орлова',
    role: 'STUDENT',
  },
  {
    id: '00000000-0000-0000-0000-000000008002',
    username: 'i.volkov',
    displayName: 'Илья Волков',
    role: 'STUDENT',
  },
  {
    id: '00000000-0000-0000-0000-000000008003',
    username: 'a.belova',
    displayName: 'Алина Белова',
    role: 'STUDENT',
  },
  {
    id: '00000000-0000-0000-0000-000000008004',
    username: 'd.sokolov',
    displayName: 'Дмитрий Соколов',
    role: 'STUDENT',
  },
]

export const teamMemberCandidates: UserSummary[] = [
  {
    id: '00000000-0000-0000-0000-000000008101',
    username: 'n.romanov',
    displayName: 'Никита Романов',
    role: 'STUDENT',
  },
  {
    id: '00000000-0000-0000-0000-000000008102',
    username: 'e.krylova',
    displayName: 'Елена Крылова',
    role: 'STUDENT',
  },
]

export function getTeamDetailDemoData(
  projectId: string,
  teamId: string,
): TeamDetailDemoData | undefined {
  const project = getProjectDetailDemoData(projectId)
  if (!project) return undefined

  const team = project.teams.find(({ id }) => id === teamId)
  if (!team) return undefined

  const detail: Team = {
    ...team,
    createdAt: project.project.createdAt,
  }

  return {
    project: project.project,
    team: detail,
    projectTeams: project.teams,
    members,
    assignments: project.tasks.map((task, index) => ({
      id: `${team.id}-assignment-${index + 1}`,
      team,
      task,
      status:
        index === 0
          ? 'REVISION_REQUIRED'
          : index === 1
            ? 'SUBMITTED'
            : 'ASSIGNED',
      parameterValues: [],
      assignedAt: '2026-11-29T11:00:00Z',
      completedAt: null,
    })),
  }
}
