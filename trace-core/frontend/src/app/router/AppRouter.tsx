import { Navigate, RouterProvider, createBrowserRouter } from 'react-router-dom'
import { AppShell } from '../../components/layout/AppShell'
import { MANAGEMENT_ROLES } from '../../entities/user/model/user'
import { ProtectedRoute } from '../../features/auth/ui/ProtectedRoute'
import { RoleRoute } from '../../features/auth/ui/RoleRoute'
import { MyApplicationsPage } from '../../pages/applications/MyApplicationsPage'
import { ProfilePage } from '../../pages/profile/ProfilePage'
import { CurrentUserProjectsPage } from '../../pages/projects/CurrentUserProjectsPage'
import { ProjectApplicationsPage } from '../../pages/projects/ProjectApplicationsPage'
import { ProjectCreatePage } from '../../pages/projects/ProjectCreatePage'
import { ProjectManagementPage } from '../../pages/projects/ProjectManagementPage'
import {
  ProjectBreadcrumb,
  ProjectPage,
} from '../../pages/projects/ProjectPage'
import { ProjectsCatalogPage } from '../../pages/projects/ProjectsCatalogPage'
import { ProjectsLayout } from '../../pages/projects/ProjectsLayout'
import { MyTeamsPage } from '../../pages/teams/MyTeamsPage'
import { ProjectTeamsPage } from '../../pages/teams/ProjectTeamsPage'
import { TeamBreadcrumb, TeamPage } from '../../pages/teams/TeamPage'
import { ProjectTasksPage } from '../../pages/tasks/ProjectTasksPage'
import { TaskCreatePage } from '../../pages/tasks/TaskCreatePage'
import { TaskBreadcrumb, TaskPage } from '../../pages/tasks/TaskPage'
import {
  TaskTemplateBreadcrumb,
  TaskTemplateCreatePage,
  TaskTemplatePage,
} from '../../pages/task-templates/TaskTemplateEditorPage'
import { TaskTemplatesCatalogPage } from '../../pages/task-templates/TaskTemplatesCatalogPage'
import { WorkspacePage } from '../../pages/workspace/WorkspacePage'

const pages = {
  dashboard: {
    title: 'Главная',
    description: 'Задания, дедлайны и действия, которые требуют внимания',
    sections: [
      ['Текущие задания', 'Активная работа ваших команд'],
      ['Ближайшие дедлайны', 'Задания с ближайшим сроком сдачи'],
      ['Требуют доработки', 'Результаты, возвращённые после проверки'],
      [
        'Ожидают проверки',
        'Новые сдачи в управляемых проектах',
        MANAGEMENT_ROLES,
      ],
    ],
  },
  assignments: {
    title: 'Мои задания',
    description: 'Выполнение, отправка результатов и история попыток',
    sections: [
      ['Активные', 'Задания, над которыми можно работать'],
      ['На проверке', 'Отправленные результаты без решения'],
      ['Требуют доработки', 'Задания с замечаниями управляющего'],
      ['Завершённые', 'Принятые результаты'],
    ],
  },
  reviews: {
    title: 'Проверка',
    description: 'Очередь новых результатов и история решений',
    sections: [
      ['Ожидают проверки', 'Новые попытки сдачи по вашим проектам'],
      ['История проверок', 'Принятые и возвращённые результаты'],
    ],
  },
} as const

const router = createBrowserRouter([
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppShell />,
        children: [
          {
            index: true,
            element: <WorkspacePage {...pages.dashboard} />,
            handle: { breadcrumb: 'Главная' },
          },
          {
            path: 'projects',
            element: <ProjectsLayout />,
            handle: { breadcrumb: 'Проекты' },
            children: [
              {
                index: true,
                element: <Navigate to="catalog" replace />,
              },
              {
                path: 'catalog',
                element: <ProjectsCatalogPage />,
                handle: { breadcrumb: 'Каталог' },
              },
              {
                path: 'participating',
                element: <CurrentUserProjectsPage scope="participating" />,
                handle: { breadcrumb: 'Участвую' },
              },
              {
                path: 'managed',
                element: <CurrentUserProjectsPage scope="managed" />,
                handle: { breadcrumb: 'Управляю' },
              },
              {
                path: 'new',
                element: <ProjectCreatePage />,
                handle: { breadcrumb: 'Создание' },
              },
              {
                path: ':projectId',
                handle: { breadcrumb: <ProjectBreadcrumb /> },
                children: [
                  {
                    index: true,
                    element: <ProjectPage />,
                  },
                  {
                    path: 'manage',
                    element: <ProjectManagementPage />,
                    handle: { breadcrumb: 'Управление' },
                  },
                  {
                    path: 'applications',
                    element: <ProjectApplicationsPage />,
                    handle: { breadcrumb: 'Заявки' },
                  },
                  {
                    path: 'teams',
                    handle: { breadcrumb: 'Команды' },
                    children: [
                      {
                        index: true,
                        element: <ProjectTeamsPage />,
                      },
                      {
                        path: ':teamId',
                        element: <TeamPage />,
                        handle: { breadcrumb: <TeamBreadcrumb /> },
                      },
                    ],
                  },
                  {
                    path: 'tasks',
                    handle: { breadcrumb: 'Задания' },
                    children: [
                      {
                        index: true,
                        element: <ProjectTasksPage />,
                      },
                      {
                        path: 'new',
                        element: <TaskCreatePage />,
                        handle: { breadcrumb: 'Создание' },
                      },
                      {
                        path: ':taskId',
                        element: <TaskPage />,
                        handle: { breadcrumb: <TaskBreadcrumb /> },
                      },
                    ],
                  },
                ],
              },
            ],
          },
          {
            path: 'teams',
            element: <MyTeamsPage />,
            handle: { breadcrumb: 'Мои команды' },
          },
          {
            path: 'assignments',
            element: <WorkspacePage {...pages.assignments} />,
            handle: { breadcrumb: 'Мои задания' },
          },
          {
            path: 'reviews',
            element: (
              <RoleRoute allowedRoles={MANAGEMENT_ROLES}>
                <WorkspacePage {...pages.reviews} />
              </RoleRoute>
            ),
            handle: { breadcrumb: 'Проверка' },
          },
          {
            path: 'applications',
            element: <MyApplicationsPage />,
            handle: { breadcrumb: 'Заявки' },
          },
          {
            path: 'task-templates',
            handle: { breadcrumb: 'Шаблоны' },
            children: [
              {
                index: true,
                element: <TaskTemplatesCatalogPage />,
              },
              {
                path: 'new',
                element: <TaskTemplateCreatePage />,
                handle: { breadcrumb: 'Создание' },
              },
              {
                path: ':templateId',
                element: <TaskTemplatePage />,
                handle: { breadcrumb: <TaskTemplateBreadcrumb /> },
              },
            ],
          },
          {
            path: 'profile',
            element: <ProfilePage />,
            handle: { breadcrumb: 'Профиль' },
          },
        ],
      },
    ],
  },
  {
    path: '*',
    element: <Navigate to="/" replace />,
  },
])

export function AppRouter() {
  return <RouterProvider router={router} />
}
