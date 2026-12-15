import { Plus } from 'lucide-react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { SectionTabs } from '../../components/navigation/SectionTabs'
import { Button } from '../../components/ui/Button'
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
        <div className={styles.navigation}>
          <SectionTabs
            activeId={activeSection.id}
            ariaLabel="Разделы проектов"
            items={projectSections}
          />
          <Button asChild variant="primary">
            <Link to="/projects/new">
              <Plus size={16} />
              Создать проект
            </Link>
          </Button>
        </div>
      )}

      <div className={styles.contentTransition} key={pathname}>
        <Outlet />
      </div>
    </div>
  )
}
