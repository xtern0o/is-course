import {
  ClipboardCheck,
  FolderKanban,
  House,
  Inbox,
  LayoutTemplate,
  ListTodo,
  Menu,
  Moon,
  Sun,
  UserRound,
  UsersRound,
  Workflow,
  X,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useTheme } from '../../app/providers/useTheme'
import { useCurrentUser } from '../../entities/user/api/useCurrentUser'
import {
  getUserInitials,
  getUserRoleLabel,
  hasAnyRole,
  MANAGEMENT_ROLES,
  type UserRole,
} from '../../entities/user/model/user'
import { cn } from '../../shared/lib/cn'
import { Breadcrumbs } from '../navigation/Breadcrumbs'
import { Button } from '../ui/Button'
import styles from './AppShell.module.css'

interface NavigationItem {
  label: string
  path: string
  icon: LucideIcon
  allowedRoles?: readonly UserRole[]
}

const navigation: NavigationItem[] = [
  { label: 'Главная', path: '/', icon: House },
  { label: 'Проекты', path: '/projects', icon: FolderKanban },
  { label: 'Мои команды', path: '/teams', icon: UsersRound },
  { label: 'Мои задания', path: '/assignments', icon: ListTodo },
  {
    label: 'Проверка',
    path: '/reviews',
    icon: ClipboardCheck,
    allowedRoles: MANAGEMENT_ROLES,
  },
  { label: 'Заявки', path: '/applications', icon: Inbox },
  { label: 'Шаблоны', path: '/task-templates', icon: LayoutTemplate },
]

export function AppShell() {
  const { pathname } = useLocation()
  const routeSection = pathname.split('/')[1] || 'home'
  const { theme, toggleTheme } = useTheme()
  const [menuOpen, setMenuOpen] = useState(false)
  const { data: currentUser } = useCurrentUser()
  const visibleNavigation = navigation.filter(
    ({ allowedRoles }) =>
      !allowedRoles ||
      (currentUser && hasAnyRole(currentUser.role, allowedRoles)),
  )

  return (
    <div className={styles.shell}>
      <aside
        className={cn(styles.sidebar, menuOpen && styles.sidebarOpen)}
        aria-label="Основная навигация"
      >
        <div className={styles.sidebarHeader}>
          <NavLink
            className={styles.brand}
            to="/"
            onClick={() => setMenuOpen(false)}
          >
            <span className={styles.brandMark} aria-hidden="true">
              <Workflow size={18} strokeWidth={2.2} />
            </span>
            <span>Trace</span>
          </NavLink>
          <Button
            className={styles.closeMenu}
            variant="ghost"
            size="icon"
            onClick={() => setMenuOpen(false)}
            aria-label="Закрыть меню"
          >
            <X size={20} />
          </Button>
        </div>

        <nav className={styles.navigation}>
          {visibleNavigation.map(({ icon: Icon, label, path }) => (
            <NavLink
              key={path}
              to={path}
              end={path === '/'}
              onClick={() => setMenuOpen(false)}
              className={({ isActive }) =>
                cn(
                  styles.navigationItem,
                  isActive && styles.navigationItemActive,
                )
              }
            >
              <Icon size={18} strokeWidth={1.9} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className={styles.sidebarFooter}>
          <NavLink
            to="/profile"
            onClick={() => setMenuOpen(false)}
            className={({ isActive }) =>
              cn(styles.profile, isActive && styles.navigationItemActive)
            }
          >
            <span className={styles.avatar} aria-hidden="true">
              {currentUser ? (
                getUserInitials(currentUser)
              ) : (
                <UserRound size={17} />
              )}
            </span>
            <span className={styles.profileText}>
              <strong>{currentUser?.displayName ?? 'Профиль'}</strong>
              <small>
                {currentUser
                  ? getUserRoleLabel(currentUser.role)
                  : 'Загрузка профиля'}
              </small>
            </span>
          </NavLink>
        </div>
      </aside>

      {menuOpen && (
        <button
          type="button"
          className={styles.backdrop}
          onClick={() => setMenuOpen(false)}
          aria-label="Закрыть меню"
        />
      )}

      <div className={styles.workspace}>
        <header className={styles.topbar}>
          <div className={styles.topbarTitle}>
            <Button
              className={styles.openMenu}
              variant="ghost"
              size="icon"
              onClick={() => setMenuOpen(true)}
              aria-label="Открыть меню"
            >
              <Menu size={20} />
            </Button>
            <Breadcrumbs />
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            aria-label={
              theme === 'light'
                ? 'Включить тёмную тему'
                : 'Включить светлую тему'
            }
          >
            {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
          </Button>
        </header>

        <main className={styles.content}>
          <div className={styles.routeTransition} key={routeSection}>
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
