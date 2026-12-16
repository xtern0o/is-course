import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Download,
  FileText,
  LoaderCircle,
  MessageSquareText,
  RefreshCw,
  RotateCcw,
} from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { SectionTabs } from '../../components/navigation/SectionTabs'
import { Button } from '../../components/ui/Button'
import { reviewSubmission } from '../../entities/review/api/review-api'
import {
  reviewKeys,
  useCurrentUserReviews,
  usePendingReviews,
} from '../../entities/review/api/useSubmissionReviews'
import type {
  PendingReviewSubmission,
  ReviewDecision,
} from '../../entities/review/model/review'
import {
  downloadSubmissionAttachment,
  getSubmission,
} from '../../entities/submission/api/submission-api'
import type {
  Submission,
  SubmissionAttachment,
} from '../../entities/submission/model/submission'
import { useCurrentUser } from '../../entities/user/api/useCurrentUser'
import { getUserInitials } from '../../entities/user/model/user'
import { cn } from '../../shared/lib/cn'
import { useRealtimeEvent } from '../../shared/realtime/model/realtime-store'
import { useRealtimeAttention } from '../../shared/realtime/model/useRealtimeAttention'
import styles from './ReviewsPage.module.css'

type ReviewTab = 'pending' | 'history'

const tabs = [
  { id: 'pending', label: 'Ожидают проверки' },
  { id: 'history', label: 'История проверок' },
] as const

const dateTimeFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

export function ReviewsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const tab: ReviewTab =
    searchParams.get('tab') === 'history' ? 'history' : 'pending'

  const setTab = (nextTab: ReviewTab) => {
    const next = new URLSearchParams(searchParams)
    if (nextTab === 'pending') next.delete('tab')
    else next.set('tab', nextTab)
    setSearchParams(next, { replace: true })
  }

  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}>
        <div>
          <h1>Проверка</h1>
          <p>Результаты по вашим проектам и командам, где вы капитан</p>
        </div>
      </header>

      <SectionTabs
        activeId={tab}
        ariaLabel="Разделы проверки"
        items={tabs}
        onChange={setTab}
      />

      <div className={styles.tabContent} key={tab}>
        {tab === 'pending' ? (
          <PendingReviews
            key={searchParams.get('submission')}
            requestedId={searchParams.get('submission')}
          />
        ) : (
          <ReviewHistory />
        )}
      </div>
    </div>
  )
}

function PendingReviews({ requestedId }: { requestedId: string | null }) {
  const queryClient = useQueryClient()
  const currentUserQuery = useCurrentUser()
  const pendingQuery = usePendingReviews()
  const items = pendingQuery.data?.pages.flatMap(({ content }) => content) ?? []
  const [selectedId, setSelectedId] = useState<string | null>(requestedId)
  const selected =
    selectedId === null ? items[0] : items.find(({ id }) => id === selectedId)
  const submissionQuery = useQuery({
    queryKey: ['submissions', 'detail', selected?.id],
    queryFn: () => getSubmission(selected!.id),
    enabled: Boolean(selected),
  })
  const [decision, setDecision] = useState<ReviewDecision>('ACCEPTED')
  const [comment, setComment] = useState('')
  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const realtimeSignal = useRealtimeEvent(
    ['SUBMISSIONS_CHANGED', 'REVIEW_CHANGED'],
    (event) => event.scope === 'USER',
  )
  const realtimeAttention = useRealtimeAttention(realtimeSignal)

  const selectSubmission = (id: string) => {
    setSelectedId(id)
    setDecision('ACCEPTED')
    setComment('')
  }

  const mutation = useMutation({
    mutationFn: () =>
      reviewSubmission(selected!.id, {
        decision,
        comment: comment.trim() || null,
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: reviewKeys.pending() }),
        queryClient.invalidateQueries({ queryKey: reviewKeys.all }),
        queryClient.invalidateQueries({ queryKey: ['assignments'] }),
        queryClient.invalidateQueries({ queryKey: ['submissions'] }),
      ])
      setDecision('ACCEPTED')
      setComment('')
      setSelectedId(null)
    },
  })

  const download = async (attachment: SubmissionAttachment) => {
    setDownloadingId(attachment.id)
    try {
      await downloadSubmissionAttachment(attachment)
    } finally {
      setDownloadingId(null)
    }
  }

  if (pendingQuery.isPending) return <LoadingState label="Загружаем очередь" />

  if (pendingQuery.isError && items.length === 0) {
    return (
      <EmptyState
        error
        title="Не удалось загрузить очередь"
        description="Попробуйте повторить запрос"
        action={() => void pendingQuery.refetch()}
      />
    )
  }

  if (items.length === 0) {
    return (
      <EmptyState
        title="Очередь пуста"
        description="Новые попытки доступных вам команд появятся здесь"
      />
    )
  }

  const ownSubmission = selected?.submittedBy.id === currentUserQuery.data?.id
  const revisionCommentMissing =
    decision === 'REVISION_REQUIRED' && !comment.trim()

  return (
    <div className={styles.reviewWorkspace}>
      <section
        className={cn(
          styles.queue,
          realtimeAttention && styles.realtimeAttention,
        )}
      >
        <header className={styles.sectionHeader}>
          <div>
            <h2>Очередь</h2>
            <p>Сначала показаны самые ранние попытки</p>
          </div>
          <span>{items.length}</span>
        </header>

        <div className={styles.queueList}>
          {items.map((item) => (
            <PendingReviewRow
              active={item.id === selected?.id}
              item={item}
              key={item.id}
              onClick={() => selectSubmission(item.id)}
            />
          ))}
        </div>

        {pendingQuery.hasNextPage && (
          <div className={styles.loadMore}>
            <Button
              disabled={pendingQuery.isFetchingNextPage}
              onClick={() => void pendingQuery.fetchNextPage()}
              size="small"
              variant="ghost"
            >
              {pendingQuery.isFetchingNextPage && (
                <LoaderCircle className={styles.spinner} size={15} />
              )}
              Показать ещё
            </Button>
          </div>
        )}
      </section>

      <section className={styles.reviewDetail}>
        {!selected ? (
          <EmptyState
            title="Выберите работу из очереди"
            description="Выбранная попытка больше не отображается в списке"
          />
        ) : submissionQuery.isPending ? (
          <LoadingState label="Открываем попытку" compact />
        ) : submissionQuery.isError || !submissionQuery.data ? (
          <EmptyState
            error
            title="Не удалось открыть попытку"
            description="Данные могли измениться"
            action={() => void submissionQuery.refetch()}
          />
        ) : (
          <>
            <SubmissionDetail
              downloadingId={downloadingId}
              item={selected}
              onDownload={download}
              submission={submissionQuery.data}
            />

            <div className={styles.decisionForm}>
              <header>
                <h3>Решение</h3>
                <p>Результат сразу изменит статус задания команды</p>
              </header>

              <div className={styles.decisionOptions}>
                <button
                  className={cn(
                    styles.decisionOption,
                    styles.acceptOption,
                    decision === 'ACCEPTED' && styles.selectedDecision,
                  )}
                  onClick={() => {
                    setSelectedId(selected.id)
                    setDecision('ACCEPTED')
                  }}
                  type="button"
                >
                  <CheckCircle2 size={18} />
                  <span>
                    <strong>Принять</strong>
                    <small>Завершить назначение</small>
                  </span>
                </button>
                <button
                  className={cn(
                    styles.decisionOption,
                    styles.revisionOption,
                    decision === 'REVISION_REQUIRED' && styles.selectedDecision,
                  )}
                  onClick={() => {
                    setSelectedId(selected.id)
                    setDecision('REVISION_REQUIRED')
                  }}
                  type="button"
                >
                  <RotateCcw size={18} />
                  <span>
                    <strong>Вернуть</strong>
                    <small>Запросить доработку</small>
                  </span>
                </button>
              </div>

              <label className={styles.commentField}>
                <span>
                  Комментарий
                  {decision === 'REVISION_REQUIRED' && (
                    <small>обязательно</small>
                  )}
                </span>
                <textarea
                  maxLength={10_000}
                  onChange={(event) => {
                    setSelectedId(selected.id)
                    setComment(event.target.value)
                  }}
                  placeholder={
                    decision === 'REVISION_REQUIRED'
                      ? 'Объясните, что нужно исправить'
                      : 'Короткий комментарий к результату'
                  }
                  rows={4}
                  value={comment}
                />
              </label>

              {ownSubmission && (
                <div className={styles.selfReviewWarning}>
                  <AlertCircle size={16} />
                  Нельзя проверять собственную попытку
                </div>
              )}

              <Button
                disabled={
                  mutation.isPending || ownSubmission || revisionCommentMissing
                }
                onClick={() => mutation.mutate()}
                variant="primary"
              >
                {mutation.isPending && (
                  <LoaderCircle className={styles.spinner} size={16} />
                )}
                Сохранить решение
              </Button>
            </div>
          </>
        )}
      </section>
    </div>
  )
}

function PendingReviewRow({
  item,
  active,
  onClick,
}: {
  item: PendingReviewSubmission
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      className={cn(styles.queueItem, active && styles.activeQueueItem)}
      onClick={onClick}
      type="button"
    >
      <span className={styles.avatar}>{getUserInitials(item.submittedBy)}</span>
      <span className={styles.queueMain}>
        <strong>{item.taskTitle}</strong>
        <small>
          {item.projectName} / {item.teamName}
        </small>
        <span>
          {item.submittedBy.displayName} · попытка {item.attemptNumber}
        </span>
        {item.late && (
          <span className={styles.lateLabel}>Сдано с опозданием</span>
        )}
      </span>
      <time dateTime={item.submittedAt}>
        {dateTimeFormatter.format(new Date(item.submittedAt))}
      </time>
    </button>
  )
}

function SubmissionDetail({
  item,
  submission,
  downloadingId,
  onDownload,
}: {
  item: PendingReviewSubmission
  submission: Submission
  downloadingId: string | null
  onDownload: (attachment: SubmissionAttachment) => Promise<void>
}) {
  return (
    <div className={styles.submissionDetail}>
      <header>
        <div>
          <span>Попытка №{item.attemptNumber}</span>
          <h2>{item.taskTitle}</h2>
        </div>
        <div className={styles.submissionTime}>
          {submission.late && <span>Сдано с опозданием</span>}
          <time dateTime={item.submittedAt}>
            {dateTimeFormatter.format(new Date(item.submittedAt))}
          </time>
        </div>
      </header>

      <div className={styles.contextLinks}>
        <Link to={`/projects/${item.projectId}`}>{item.projectName}</Link>
        <span>/</span>
        <Link to={`/projects/${item.projectId}/teams/${item.teamId}`}>
          {item.teamName}
        </Link>
      </div>

      <div className={styles.submitter}>
        <span className={styles.avatar}>
          {getUserInitials(item.submittedBy)}
        </span>
        <div>
          <strong>{item.submittedBy.displayName}</strong>
          <small>@{item.submittedBy.username}</small>
        </div>
      </div>

      {submission.content ? (
        <p className={styles.submissionContent}>{submission.content}</p>
      ) : (
        <p className={styles.noContent}>Результат передан только файлами</p>
      )}

      {submission.attachments.length > 0 && (
        <div className={styles.attachments}>
          {submission.attachments.map((attachment) => (
            <button
              disabled={downloadingId === attachment.id}
              key={attachment.id}
              onClick={() => void onDownload(attachment)}
              type="button"
            >
              {downloadingId === attachment.id ? (
                <LoaderCircle className={styles.spinner} size={16} />
              ) : (
                <FileText size={16} />
              )}
              <span>
                <strong>{attachment.originalName}</strong>
                <small>{formatFileSize(attachment.sizeBytes)}</small>
              </span>
              <Download size={15} />
            </button>
          ))}
        </div>
      )}

      <Link
        className={styles.openAssignment}
        to={`/assignments/${item.assignmentId}?submission=${item.id}`}
      >
        Открыть задание и обсуждение
      </Link>
    </div>
  )
}

function ReviewHistory() {
  const [decision, setDecision] = useState<ReviewDecision | undefined>()
  const historyQuery = useCurrentUserReviews(decision)
  const reviews =
    historyQuery.data?.pages.flatMap(({ content }) => content) ?? []

  return (
    <section className={styles.history}>
      <header className={styles.historyToolbar}>
        <div>
          <h2>История решений</h2>
          <p>Все выполненные вами проверки</p>
        </div>
        <label>
          <span>Решение</span>
          <div>
            <select
              onChange={(event) =>
                setDecision(
                  (event.target.value || undefined) as
                    ReviewDecision | undefined,
                )
              }
              value={decision ?? ''}
            >
              <option value="">Все решения</option>
              <option value="ACCEPTED">Принято</option>
              <option value="REVISION_REQUIRED">На доработку</option>
            </select>
            <ChevronDown size={15} />
          </div>
        </label>
      </header>

      {historyQuery.isPending && (
        <LoadingState label="Загружаем историю" compact />
      )}

      {historyQuery.isError && reviews.length === 0 && (
        <EmptyState
          error
          title="Не удалось загрузить историю"
          description="Попробуйте повторить запрос"
          action={() => void historyQuery.refetch()}
        />
      )}

      {!historyQuery.isPending &&
        !historyQuery.isError &&
        reviews.length === 0 && (
          <EmptyState
            title="Проверок пока нет"
            description="Принятые решения останутся доступны здесь"
          />
        )}

      {reviews.length > 0 && (
        <div className={styles.historyList}>
          {reviews.map((review) => {
            const accepted = review.decision === 'ACCEPTED'
            return (
              <Link
                className={styles.historyItem}
                key={review.id}
                to={`/assignments/${review.assignmentId}?submission=${review.submissionId}`}
              >
                <span
                  className={cn(
                    styles.historyDecision,
                    accepted ? styles.accepted : styles.revision,
                  )}
                >
                  {accepted ? (
                    <CheckCircle2 size={17} />
                  ) : (
                    <RotateCcw size={17} />
                  )}
                </span>
                <span className={styles.historyMain}>
                  <strong>{review.taskTitle}</strong>
                  <small>
                    {review.projectName} / {review.teamName}
                  </small>
                  <span>
                    {review.submittedBy.displayName} · попытка{' '}
                    {review.attemptNumber}
                  </span>
                </span>
                <span
                  className={cn(
                    styles.decisionBadge,
                    accepted ? styles.accepted : styles.revision,
                  )}
                >
                  {accepted ? 'Принято' : 'На доработку'}
                </span>
                <time dateTime={review.reviewedAt}>
                  {dateTimeFormatter.format(new Date(review.reviewedAt))}
                </time>
              </Link>
            )
          })}
        </div>
      )}

      {historyQuery.hasNextPage && (
        <div className={styles.loadMore}>
          <Button
            disabled={historyQuery.isFetchingNextPage}
            onClick={() => void historyQuery.fetchNextPage()}
            variant="secondary"
          >
            {historyQuery.isFetchingNextPage && (
              <LoaderCircle className={styles.spinner} size={16} />
            )}
            Показать ещё
          </Button>
        </div>
      )}
    </section>
  )
}

function LoadingState({
  label,
  compact = false,
}: {
  label: string
  compact?: boolean
}) {
  return (
    <div className={cn(styles.state, compact && styles.compactState)}>
      <LoaderCircle className={styles.spinner} size={20} />
      <span>{label}</span>
    </div>
  )
}

function EmptyState({
  title,
  description,
  error = false,
  action,
}: {
  title: string
  description: string
  error?: boolean
  action?: () => void
}) {
  return (
    <div className={styles.state} role={error ? 'alert' : undefined}>
      {error ? <AlertCircle size={21} /> : <MessageSquareText size={21} />}
      <strong>{title}</strong>
      <span>{description}</span>
      {action && (
        <Button onClick={action} size="small" variant="secondary">
          <RefreshCw size={15} />
          Повторить
        </Button>
      )}
    </div>
  )
}

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} Б`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`
  return `${(bytes / 1024 / 1024).toFixed(1)} МБ`
}
