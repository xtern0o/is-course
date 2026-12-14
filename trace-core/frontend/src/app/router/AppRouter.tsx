import { Navigate, RouterProvider, createBrowserRouter } from 'react-router-dom'
import { BreadcrumbTrail } from '../../components/navigation/Breadcrumbs'
import { AppShell } from '../../components/layout/AppShell'
import { ProtectedRoute } from '../../features/auth/ui/ProtectedRoute'
import { MyApplicationsPage } from '../../pages/applications/MyApplicationsPage'
import {
  AssignmentBreadcrumb,
  AssignmentPage,
} from '../../pages/assignments/AssignmentPage'
import { MyAssignmentsPage } from '../../pages/assignments/MyAssignmentsPage'
import { DashboardPage } from '../../pages/dashboard/DashboardPage'
import { ProfilePage } from '../../pages/profile/ProfilePage'
import { ReviewsPage } from '../../pages/reviews/ReviewsPage'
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

const router = createBrowserRouter([
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppShell />,
        children: [
          {
            index: true,
            element: <DashboardPage />,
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
                handle: {
                  breadcrumbTrail: (
                    <BreadcrumbTrail
                      items={[
                        { href: '/projects/catalog', label: 'Проекты' },
                        { href: '/projects/managed', label: 'Управляю' },
                        { label: 'Создание' },
                      ]}
                    />
                  ),
                },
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
            handle: { breadcrumb: 'Мои задания' },
            children: [
              {
                index: true,
                element: <MyAssignmentsPage />,
              },
              {
                path: ':assignmentId',
                element: <AssignmentPage />,
                handle: { breadcrumbTrail: <AssignmentBreadcrumb /> },
              },
            ],
          },
          {
            path: 'reviews',
            element: <ReviewsPage />,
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
