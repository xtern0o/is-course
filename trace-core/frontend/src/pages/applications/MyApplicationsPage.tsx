import {
  AlertCircle,
  Inbox,
  LoaderCircle,
  RefreshCw,
  Undo2,
} from 'lucide-react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  SectionTabs,
  type SectionTabItem,
} from '../../components/navigation/SectionTabs'
import { Button } from '../../components/ui/Button'
import { withdrawTeamApplication } from '../../entities/team-application/api/team-application-api'
import {
  teamApplicationKeys,
  useCurrentUserApplications,
} from '../../entities/team-application/api/useCurrentUserApplications'
import { type TeamApplicationStatus } from '../../entities/team-application/model/team-application'
import { ApplicationTextBlock } from '../../entities/team-application/ui/ApplicationTextBlock'
import { TeamApplicationStatusBadge } from '../../entities/team-application/ui/TeamApplicationStatusBadge'
import styles from './MyApplicationsPage.module.css'

type ApplicationFilter = 'ALL' | TeamApplicationStatus

const filters: readonly SectionTabItem<ApplicationFilter>[] = [
  { id: 'ALL', label: 'Все' },
  { id: 'PENDING', label: 'Ожидают' },
  { id: 'ACCEPTED', label: 'Приняты' },
  { id: 'REJECTED', label: 'Отклонены' },
]

const dateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

export function MyApplicationsPage() {
  const queryClient = useQueryClient()
  const [status, setStatus] = useState<ApplicationFilter>('ALL')
  const [confirmWithdraw, setConfirmWithdraw] = useState<string>()
  const applicationsQuery = useCurrentUserApplications()
  const withdrawMutation = useMutation({
    mutationFn: withdrawTeamApplication,
    onSuccess: () => {
      setConfirmWithdraw(undefined)
      void queryClient.invalidateQueries({
        queryKey: teamApplicationKeys.all,
      })
    },
  })
  const applications = useMemo(
    () =>
      (applicationsQuery.data?.content ?? []).filter(
        (application) => status === 'ALL' || application.status === status,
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

      <SectionTabs
        activeId={status}
        ariaLabel="Статус заявок"
        items={filters}
        onChange={setStatus}
      />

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
                <div className={styles.applicationActions}>
                  <TeamApplicationStatusBadge status={application.status} />
                  {application.status === 'PENDING' && (
                    <Button
                      disabled={withdrawMutation.isPending}
                      onClick={() => {
                        if (confirmWithdraw !== application.id) {
                          setConfirmWithdraw(application.id)
                          return
                        }
                        withdrawMutation.mutate(application.id)
                      }}
                      size="small"
                      variant={
                        confirmWithdraw === application.id
                          ? 'danger'
                          : 'secondary'
                      }
                    >
                      {withdrawMutation.isPending &&
                      withdrawMutation.variables === application.id ? (
                        <LoaderCircle size={14} />
                      ) : (
                        <Undo2 size={14} />
                      )}
                      {confirmWithdraw === application.id
                        ? 'Подтвердить'
                        : 'Отозвать'}
                    </Button>
                  )}
                </div>
              </header>

              <ApplicationTextBlock
                kind="letter"
                text={application.message || 'Письмо не добавлено'}
              />

              {application.reviewComment && (
                <ApplicationTextBlock
                  kind="review"
                  text={application.reviewComment}
                />
              )}
            </article>
          ))}
        </section>
      )}
    </div>
  )
}
