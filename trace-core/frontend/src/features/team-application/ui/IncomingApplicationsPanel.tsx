import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  Check,
  Inbox,
  LoaderCircle,
  RefreshCw,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../../components/ui/Button'
import {
  acceptTeamApplication,
  rejectTeamApplication,
} from '../../../entities/team-application/api/team-application-api'
import {
  teamApplicationKeys,
  useProjectApplications,
  useTeamApplications,
} from '../../../entities/team-application/api/useCurrentUserApplications'
import {
  getTeamApplicationStatusLabel,
  type TeamApplication,
  type TeamApplicationStatus,
} from '../../../entities/team-application/model/team-application'
import { ApplicationTextBlock } from '../../../entities/team-application/ui/ApplicationTextBlock'
import { TeamApplicationStatusBadge } from '../../../entities/team-application/ui/TeamApplicationStatusBadge'
import { teamKeys } from '../../../entities/team/api/useProjectTeams'
import { getUserInitials } from '../../../entities/user/model/user'
import { cn } from '../../../shared/lib/cn'
import styles from './IncomingApplicationsPanel.module.css'

type ApplicationScope =
  { type: 'team'; id: string } | { type: 'project'; id: string }

type Decision =
  | { type: 'accept'; application: TeamApplication }
  | {
      type: 'reject'
      application: TeamApplication
      reviewComment: string | null
    }

const filters: {
  label: string
  value: TeamApplicationStatus | undefined
}[] = [
  { label: 'Ожидают', value: 'PENDING' },
  { label: 'Все', value: undefined },
  { label: 'Приняты', value: 'ACCEPTED' },
  { label: 'Отклонены', value: 'REJECTED' },
]

const dateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
})

export function IncomingApplicationsPanel({
  scope,
  enabled = true,
  showHeader = true,
  readOnly = false,
}: {
  scope: ApplicationScope
  enabled?: boolean
  showHeader?: boolean
  readOnly?: boolean
}) {
  const queryClient = useQueryClient()
  const [status, setStatus] = useState<TeamApplicationStatus | undefined>(
    'PENDING',
  )
  const [rejectingId, setRejectingId] = useState<string>()
  const [reviewComment, setReviewComment] = useState('')

  const teamQuery = useTeamApplications(
    scope.type === 'team' ? scope.id : '',
    status,
    enabled && scope.type === 'team',
  )
  const projectQuery = useProjectApplications(
    scope.type === 'project' ? scope.id : '',
    status,
    enabled && scope.type === 'project',
  )
  const applicationsQuery = scope.type === 'team' ? teamQuery : projectQuery
  const applicationPages = applicationsQuery.data?.pages
  const applications = useMemo(
    () => applicationPages?.flatMap(({ content }) => content) ?? [],
    [applicationPages],
  )

  const groups = useMemo(() => {
    if (scope.type === 'team') return []

    const grouped = new Map<
      string,
      { team: TeamApplication['team']; applications: TeamApplication[] }
    >()

    applications.forEach((application) => {
      const current = grouped.get(application.team.id)
      if (current) current.applications.push(application)
      else {
        grouped.set(application.team.id, {
          team: application.team,
          applications: [application],
        })
      }
    })

    return [...grouped.values()]
  }, [applications, scope.type])

  const decisionMutation = useMutation({
    mutationFn: (decision: Decision) =>
      decision.type === 'accept'
        ? acceptTeamApplication(decision.application.id)
        : rejectTeamApplication(
            decision.application.id,
            decision.reviewComment,
          ),
    onSuccess: (_, decision) => {
      setRejectingId(undefined)
      setReviewComment('')
      void queryClient.invalidateQueries({
        queryKey: teamApplicationKeys.all,
      })
      void queryClient.invalidateQueries({
        queryKey: teamKeys.members(decision.application.team.id),
      })
    },
  })

  const renderApplication = (application: TeamApplication) => (
    <ApplicationCard
      application={application}
      busy={
        decisionMutation.isPending &&
        decisionMutation.variables.application.id === application.id
      }
      rejecting={rejectingId === application.id}
      reviewComment={rejectingId === application.id ? reviewComment : ''}
      readOnly={readOnly}
      key={application.id}
      onAccept={() => decisionMutation.mutate({ type: 'accept', application })}
      onCancelReject={() => {
        setRejectingId(undefined)
        setReviewComment('')
      }}
      onCommentChange={setReviewComment}
      onReject={() => {
        if (rejectingId !== application.id) {
          setRejectingId(application.id)
          setReviewComment('')
          return
        }

        decisionMutation.mutate({
          type: 'reject',
          application,
          reviewComment: reviewComment.trim() || null,
        })
      }}
    />
  )

  return (
    <section className={styles.panel}>
      {showHeader && (
        <header className={styles.header}>
          <div>
            <span className={styles.eyebrow}>Входящие заявки</span>
            <h2>
              {scope.type === 'team'
                ? 'Кандидаты в команду'
                : 'Очередь по командам'}
            </h2>
            <p>
              {scope.type === 'team'
                ? 'Рассмотрите письмо кандидата и примите решение'
                : 'Откройте нужную команду или рассмотрите заявку прямо здесь'}
            </p>
          </div>
          <span className={styles.count}>{applications.length}</span>
        </header>
      )}

      <div className={styles.filters} role="group" aria-label="Статус заявки">
        {filters.map((filter) => (
          <button
            className={cn(
              styles.filter,
              status === filter.value && styles.activeFilter,
            )}
            key={filter.label}
            onClick={() => {
              setStatus(filter.value)
              setRejectingId(undefined)
              setReviewComment('')
            }}
            type="button"
          >
            {filter.label}
          </button>
        ))}
      </div>

      {applicationsQuery.isPending && <ApplicationsSkeleton />}

      {applicationsQuery.isError && (
        <div className={styles.state} role="alert">
          <AlertCircle size={22} />
          <h3>Не удалось загрузить заявки</h3>
          <p>Повторите запрос через несколько секунд</p>
          <Button
            onClick={() => void applicationsQuery.refetch()}
            variant="secondary"
          >
            <RefreshCw size={16} />
            Повторить
          </Button>
        </div>
      )}

      {!applicationsQuery.isPending &&
        !applicationsQuery.isError &&
        applications.length === 0 && (
          <div className={styles.state}>
            <Inbox size={22} />
            <h3>
              {status === 'PENDING'
                ? 'Новых заявок пока нет'
                : 'Заявки с таким статусом не найдены'}
            </h3>
            <p>
              {status === 'PENDING'
                ? 'Когда кандидат отправит заявку, она появится здесь'
                : 'Выберите другой фильтр'}
            </p>
          </div>
        )}

      {applications.length > 0 && scope.type === 'team' && (
        <div className={styles.list}>{applications.map(renderApplication)}</div>
      )}

      {groups.length > 0 && (
        <div className={styles.groups}>
          {groups.map(({ team, applications: teamApplications }) => (
            <section className={styles.group} key={team.id}>
              <header className={styles.groupHeader}>
                <div>
                  <h3>
                    <Link
                      to={`/projects/${team.projectId}/teams/${team.id}?tab=applications`}
                    >
                      {team.name}
                    </Link>
                  </h3>
                  <p>{team.description || 'Описание команды не добавлено'}</p>
                </div>
                <div className={styles.groupActions}>
                  <span>{formatApplicationCount(teamApplications.length)}</span>
                </div>
              </header>
              <div className={styles.list}>
                {teamApplications.map(renderApplication)}
              </div>
            </section>
          ))}
        </div>
      )}

      {applicationsQuery.hasNextPage && (
        <footer className={styles.footer}>
          <Button
            disabled={applicationsQuery.isFetchingNextPage}
            onClick={() => void applicationsQuery.fetchNextPage()}
            variant="secondary"
          >
            {applicationsQuery.isFetchingNextPage && (
              <LoaderCircle className={styles.spinner} size={16} />
            )}
            {applicationsQuery.isFetchingNextPage
              ? 'Загружаем'
              : 'Загрузить ещё'}
          </Button>
        </footer>
      )}
    </section>
  )
}

function ApplicationCard({
  application,
  busy,
  rejecting,
  readOnly,
  reviewComment,
  onAccept,
  onReject,
  onCancelReject,
  onCommentChange,
}: {
  application: TeamApplication
  busy: boolean
  rejecting: boolean
  readOnly: boolean
  reviewComment: string
  onAccept: () => void
  onReject: () => void
  onCancelReject: () => void
  onCommentChange: (value: string) => void
}) {
  return (
    <article className={styles.application}>
      <div className={styles.applicant}>
        <span className={styles.avatar} aria-hidden="true">
          {getUserInitials(application.applicant)}
        </span>
        <div>
          <strong>{application.applicant.displayName}</strong>
          <span>@{application.applicant.username}</span>
        </div>
      </div>

      <div className={styles.applicationMeta}>
        <TeamApplicationStatusBadge status={application.status} />
        <time dateTime={application.createdAt}>
          {dateFormatter.format(new Date(application.createdAt))}
        </time>
      </div>

      <ApplicationTextBlock
        className={styles.applicationText}
        kind="letter"
        label="Сопроводительное письмо"
        text={application.message || 'Кандидат не добавил письмо'}
      />

      {application.reviewComment && (
        <ApplicationTextBlock
          className={styles.applicationText}
          kind="review"
          label="Комментарий к решению"
          text={application.reviewComment}
        />
      )}

      {application.status === 'PENDING' && !readOnly && (
        <div className={styles.decision}>
          {rejecting && (
            <label>
              <span>Комментарий кандидату</span>
              <textarea
                autoFocus
                maxLength={2000}
                placeholder="Коротко объясните решение, если это нужно"
                rows={3}
                value={reviewComment}
                onChange={(event) => onCommentChange(event.target.value)}
              />
            </label>
          )}
          <div className={styles.actions}>
            {rejecting && (
              <Button disabled={busy} onClick={onCancelReject} variant="ghost">
                Отмена
              </Button>
            )}
            <Button disabled={busy} onClick={onReject} variant="secondary">
              {busy && rejecting ? (
                <LoaderCircle className={styles.spinner} size={15} />
              ) : (
                <X size={16} />
              )}
              {rejecting ? 'Подтвердить отказ' : 'Отклонить'}
            </Button>
            {!rejecting && (
              <Button disabled={busy} onClick={onAccept} variant="primary">
                {busy ? (
                  <LoaderCircle className={styles.spinner} size={15} />
                ) : (
                  <Check size={16} strokeWidth={2.5} />
                )}
                Принять
              </Button>
            )}
          </div>
        </div>
      )}

      {application.reviewedAt && (
        <p className={styles.reviewedAt}>
          {getTeamApplicationStatusLabel(application.status)}{' '}
          {dateFormatter.format(new Date(application.reviewedAt))}
        </p>
      )}
    </article>
  )
}

function formatApplicationCount(count: number) {
  const mod10 = count % 10
  const mod100 = count % 100

  if (mod10 === 1 && mod100 !== 11) return `${count} заявка`
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${count} заявки`
  }
  return `${count} заявок`
}

function ApplicationsSkeleton() {
  return (
    <div className={styles.skeleton} aria-busy="true">
      {Array.from({ length: 3 }, (_, index) => (
        <span key={index} />
      ))}
    </div>
  )
}
