import { Outlet, useLocation } from 'react-router-dom'
import { SectionTabs } from '../../components/navigation/SectionTabs'
import styles from './ProjectsLayout.module.css'

const projectSections = [
  {
    id: '/projects/catalog',
    label: 'Каталог',
    to: '/projects/catalog',
  },
  {
    id: '/projects/participating',
    label: 'Участвую',
    to: '/projects/participating',
  },
  {
    id: '/projects/managed',
    label: 'Управляю',
    to: '/projects/managed',
  },
] as const

export function ProjectsLayout() {
  const { pathname } = useLocation()
  const activeSection = projectSections.find(({ id }) => id === pathname)

  return (
    <div className={styles.layout}>
      {activeSection && (
        <SectionTabs
          activeId={activeSection.id}
          ariaLabel="Разделы проектов"
          items={projectSections}
        />
      )}

      <div className={styles.contentTransition} key={pathname}>
        <Outlet />
      </div>
    </div>
  )
}
