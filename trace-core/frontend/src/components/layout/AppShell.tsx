import {
  ClipboardCheck,
  FolderKanban,
  House,
  Inbox,
  LayoutTemplate,
  ListTodo,
  Menu,
  Moon,
  ShieldCheck,
  Sun,
  UserRound,
  UsersRound,
  Bell,
  ChevronRight,
  X,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useCurrentUserAssignments } from '../../entities/assignment/api/useTeamAssignments'
import { usePendingReviews } from '../../entities/review/api/useSubmissionReviews'
import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useTheme } from '../../app/providers/useTheme'
import { useCurrentUser } from '../../entities/user/api/useCurrentUser'
import { RealtimeSync } from '../../features/realtime/RealtimeSync'
import { getUserInitials } from '../../entities/user/model/user'
import { cn } from '../../shared/lib/cn'
import { Breadcrumbs } from '../navigation/Breadcrumbs'
import { Button } from '../ui/Button'
import styles from './AppShell.module.css'

interface NavigationItem {
  label: string
  path: string
  icon: LucideIcon
}

const groups: { title: string; links: NavigationItem[] }[] = [
  {
    title: 'Работа',
    links: [
      { label: 'Главная', path: '/', icon: House },
      { label: 'Мои задания', path: '/assignments', icon: ListTodo },
      { label: 'Проверка', path: '/reviews', icon: ClipboardCheck },
    ],
  },
  {
    title: 'Проекты',
    links: [
      { label: 'Проекты', path: '/projects', icon: FolderKanban },
      { label: 'Мои команды', path: '/teams', icon: UsersRound },
      { label: 'Заявки', path: '/applications', icon: Inbox },
      { label: 'Шаблоны', path: '/task-templates', icon: LayoutTemplate },
    ],
  },
]

function countLabel(
  ...queries: {
    data?: { pages: { content: unknown[] }[] }
    hasNextPage: boolean
  }[]
) {
  if (queries.some((query) => !query.data)) return null
  const total = queries.reduce(
    (sum, query) =>
      sum +
      (query.data?.pages.reduce((n, page) => n + page.content.length, 0) ?? 0),
    0,
  )
  return String(total) + (queries.some((query) => query.hasNextPage) ? '+' : '')
}

export function AppShell() {
  const { pathname } = useLocation()
  const routeSection = pathname.split('/')[1] || 'home'
  const { theme, toggleTheme } = useTheme()
  const [menuOpen, setMenuOpen] = useState(false)
  const { data: currentUser } = useCurrentUser()
  const active = useCurrentUserAssignments({
    status: 'ASSIGNED',
    deadline: 'all',
  })
  const revisions = useCurrentUserAssignments({
    status: 'REVISION_REQUIRED',
    deadline: 'all',
  })
  const reviews = usePendingReviews()
  const counts: Record<string, string | null> = {
    '/assignments': countLabel(active, revisions),
    '/reviews': countLabel(reviews),
  }
  const themeLabel =
    theme === 'light' ? 'Включить тёмную тему' : 'Включить светлую тему'

  return (
    <div className={styles.shell}>
      <RealtimeSync />
      <aside className={cn(styles.sidebar, menuOpen && styles.sidebarOpen)}>
        <div className={styles.sidebarHeader}>
          <NavLink
            className={styles.brand}
            to="/"
            onClick={() => setMenuOpen(false)}
          >
            <span className={styles.brandMark} aria-hidden="true" />
            <span>
              TRACE<small>Личный кабинет</small>
            </span>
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

        <nav className={styles.navigation} aria-label="Основная навигация">
          {groups.map((group) => (
            <section key={group.title}>
              <h2>{group.title}</h2>
              {group.links.map(({ icon: Icon, label, path }) => (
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
                  {counts[path] && counts[path] !== '0' && (
                    <span className={styles.count}>{counts[path]}</span>
                  )}
                </NavLink>
              ))}
            </section>
          ))}
        </nav>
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
          </div>
          <div className={styles.actions}>
            <Button
              size="icon"
              onClick={toggleTheme}
              title={themeLabel}
              aria-label={themeLabel}
            >
              {theme === 'light' ? <Moon size={20} /> : <Sun size={20} />}
            </Button>
            <Button
              size="icon"
              popoverTarget="attention"
              aria-label="Требуют внимания"
            >
              <Bell size={20} />
            </Button>
            <div id="attention" popover="auto" className={styles.attention}>
              <strong>Требуют внимания</strong>
              <NavLink
                to="/assignments?status=REVISION_REQUIRED"
                onClick={(e) => e.currentTarget.parentElement?.hidePopover()}
              >
                На доработке <span>{countLabel(revisions) ?? '—'}</span>
              </NavLink>
              <NavLink
                to="/reviews"
                onClick={(e) => e.currentTarget.parentElement?.hidePopover()}
              >
                Ожидают проверки <span>{counts['/reviews'] ?? '—'}</span>
              </NavLink>
            </div>
            <NavLink
              to="/profile"
              aria-label="Профиль"
              className={styles.profile}
            >
              <span className={styles.avatar}>
                {currentUser ? (
                  getUserInitials(currentUser)
                ) : (
                  <UserRound size={18} />
                )}
              </span>
              <span className={styles.profileText}>
                <span className={styles.name}>
                  {currentUser?.displayName ?? 'Профиль'}
                </span>
                {currentUser?.role === 'ADMIN' && (
                  <span className={styles.adminBadge}>
                    <ShieldCheck size={12} />
                    Администратор
                  </span>
                )}
              </span>
              <ChevronRight size={16} />
            </NavLink>
          </div>
        </header>

        <main className={styles.content}>
          <div className={styles.routeTransition} key={routeSection}>
            {pathname.split('/').filter(Boolean).length > 1 && (
              <div className={styles.trail}>
                <Breadcrumbs />
              </div>
            )}
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
