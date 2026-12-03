import {
  AlertCircle,
  Inbox,
  LoaderCircle,
  Mail,
  MessageSquareText,
  RefreshCw,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { useCurrentUserApplications } from '../../entities/team-application/api/useCurrentUserApplications'
import { type TeamApplicationStatus } from '../../entities/team-application/model/team-application'
import { TeamApplicationStatusBadge } from '../../entities/team-application/ui/TeamApplicationStatusBadge'
import { cn } from '../../shared/lib/cn'
import styles from './MyApplicationsPage.module.css'

const filters: {
  label: string
  value: TeamApplicationStatus | undefined
}[] = [
  { label: 'Все', value: undefined },
  { label: 'Ожидают', value: 'PENDING' },
  { label: 'Приняты', value: 'ACCEPTED' },
  { label: 'Отклонены', value: 'REJECTED' },
]

const dateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

export function MyApplicationsPage() {
  const [status, setStatus] = useState<TeamApplicationStatus>()
  const applicationsQuery = useCurrentUserApplications()
  const applications = useMemo(
    () =>
      (applicationsQuery.data?.content ?? []).filter(
        (application) => !status || application.status === status,
      ),
    [applicationsQuery.data?.content, status],
  )

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1>Мои заявки</h1>
          <p>Отправленные письма и решения управляющих</p>
        </div>
        {applicationsQuery.data && (
          <span>{applicationsQuery.data.content.length}</span>
        )}
      </header>

      <nav className={styles.filters} aria-label="Статус заявок">
        {filters.map((filter) => (
          <button
            className={cn(
              styles.filter,
              status === filter.value && styles.activeFilter,
            )}
            key={filter.label}
            onClick={() => setStatus(filter.value)}
            type="button"
          >
            {filter.label}
          </button>
        ))}
      </nav>

      {applicationsQuery.isPending && (
        <div className={styles.skeleton} aria-busy="true">
          <LoaderCircle size={20} />
          Загружаем заявки
        </div>
      )}

      {applicationsQuery.isError && (
        <section className={styles.state} role="alert">
          <AlertCircle size={22} />
          <h2>Не удалось загрузить заявки</h2>
          <p>Повторите запрос через несколько секунд</p>
          <Button
            onClick={() => void applicationsQuery.refetch()}
            variant="secondary"
          >
            <RefreshCw size={16} />
            Повторить
          </Button>
        </section>
      )}

      {!applicationsQuery.isPending &&
        !applicationsQuery.isError &&
        applications.length === 0 && (
          <section className={styles.state}>
            <Inbox size={22} />
            <h2>Заявок с таким статусом нет</h2>
            <p>Подать заявку можно на странице открытой команды</p>
          </section>
        )}

      {applications.length > 0 && (
        <section className={styles.list}>
          {applications.map((application) => (
            <article className={styles.application} key={application.id}>
              <header>
                <div>
                  <Link
                    to={`/projects/${application.team.projectId}/teams/${application.team.id}`}
                  >
                    {application.team.name}
                  </Link>
                  <time dateTime={application.createdAt}>
                    Отправлена{' '}
                    {dateFormatter.format(new Date(application.createdAt))}
                  </time>
                </div>
                <TeamApplicationStatusBadge status={application.status} />
              </header>

              <div className={styles.message}>
                <span>
                  <Mail size={15} />
                  Ваше сопроводительное письмо
                </span>
                <p>{application.message || 'Письмо не добавлено'}</p>
              </div>

              {application.reviewComment && (
                <div className={styles.review}>
                  <span>
                    <MessageSquareText size={15} />
                    Комментарий управляющего
                  </span>
                  <p>{application.reviewComment}</p>
                </div>
              )}
            </article>
          ))}
        </section>
      )}
    </div>
  )
}
