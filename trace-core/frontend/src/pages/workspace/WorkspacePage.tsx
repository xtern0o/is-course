import { useCurrentUser } from '../../entities/user/api/useCurrentUser'
import { hasAnyRole, type UserRole } from '../../entities/user/model/user'
import styles from './WorkspacePage.module.css'

interface WorkspacePageProps {
  title: string
  description: string
  sections: ReadonlyArray<
    readonly [
      title: string,
      description: string,
      allowedRoles?: readonly UserRole[],
    ]
  >
}

export function WorkspacePage({
  title,
  description,
  sections,
}: WorkspacePageProps) {
  const { data: currentUser } = useCurrentUser()
  const visibleSections = sections.filter(
    ([, , allowedRoles]) =>
      !allowedRoles ||
      (currentUser && hasAnyRole(currentUser.role, allowedRoles)),
  )

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1>{title}</h1>
        <p className={styles.description}>{description}</p>
      </header>

      <div className={styles.grid}>
        {visibleSections.map(([sectionTitle, sectionDescription]) => (
          <article className={styles.card} key={sectionTitle}>
            <div>
              <h2>{sectionTitle}</h2>
              <p>{sectionDescription}</p>
            </div>
          </article>
        ))}
      </div>

      <p className={styles.notice}>
        Экран будет подключён к API в одном из следующих инкрементов
      </p>
    </div>
  )
}
