import styles from './WorkspacePage.module.css'

interface WorkspacePageProps {
  title: string
  description: string
  sections: ReadonlyArray<readonly [title: string, description: string]>
}

export function WorkspacePage({
  title,
  description,
  sections,
}: WorkspacePageProps) {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1>{title}</h1>
        <p className={styles.description}>{description}</p>
      </header>

      <div className={styles.grid}>
        {sections.map(([sectionTitle, sectionDescription]) => (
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
