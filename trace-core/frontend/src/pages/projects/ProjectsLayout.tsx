import { useLayoutEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { cn } from '../../shared/lib/cn'
import styles from './ProjectsLayout.module.css'

const projectSections = [
  { label: 'Каталог', path: '/projects/catalog' },
  { label: 'Участвую', path: '/projects/participating' },
  { label: 'Управляю', path: '/projects/managed' },
]

export function ProjectsLayout() {
  const { pathname } = useLocation()
  const showingSectionTabs = projectSections.some(
    ({ path }) => pathname === path,
  )
  const tabsRef = useRef<HTMLElement>(null)
  const tabRefs = useRef<(HTMLAnchorElement | null)[]>([])
  const [indicator, setIndicator] = useState({
    left: 0,
    width: 0,
    visible: false,
  })

  useLayoutEffect(() => {
    const updateIndicator = () => {
      const activeIndex = projectSections.findIndex(
        ({ path }) => pathname === path,
      )
      const activeTab = tabRefs.current[activeIndex]

      if (!activeTab) return

      const label = activeTab.firstElementChild as HTMLElement | null
      if (!label) return

      setIndicator({
        left: activeTab.offsetLeft + label.offsetLeft,
        width: label.offsetWidth,
        visible: true,
      })
    }

    updateIndicator()

    const observer = new ResizeObserver(updateIndicator)
    if (tabsRef.current) observer.observe(tabsRef.current)
    tabRefs.current.forEach((tab) => {
      if (tab) observer.observe(tab)
    })

    return () => observer.disconnect()
  }, [pathname])

  return (
    <div className={styles.layout}>
      {showingSectionTabs && (
        <nav
          className={styles.tabs}
          aria-label="Разделы проектов"
          ref={tabsRef}
        >
          {projectSections.map((section, index) => (
            <NavLink
              className={({ isActive }) =>
                cn(styles.tab, isActive && styles.activeTab)
              }
              key={section.path}
              ref={(node) => {
                tabRefs.current[index] = node
              }}
              to={section.path}
            >
              <span>{section.label}</span>
            </NavLink>
          ))}
          <span
            className={cn(
              styles.indicator,
              indicator.visible && styles.visibleIndicator,
            )}
            style={{
              width: indicator.width,
              transform: `translateX(${indicator.left}px)`,
            }}
            aria-hidden="true"
          />
        </nav>
      )}

      <div className={styles.contentTransition} key={pathname}>
        <Outlet />
      </div>
    </div>
  )
}
