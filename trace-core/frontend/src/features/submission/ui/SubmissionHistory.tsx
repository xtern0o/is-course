import {
  AlertCircle,
  CheckCircle2,
  ClockAlert,
  Download,
  FileText,
  LoaderCircle,
  MessageSquareText,
  RefreshCw,
  RotateCcw,
} from 'lucide-react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Button } from '../../../components/ui/Button'
import {
  createDiscussionMessage,
  updateDiscussionMessage,
} from '../../../entities/discussion/api/discussion-api'
import {
  discussionKeys,
  useDiscussionMessages,
} from '../../../entities/discussion/api/useDiscussionMessages'
import type {
  CreateDiscussionMessagePayload,
  DiscussionMessage,
} from '../../../entities/discussion/model/discussion-message'
import { useSubmissionReviews } from '../../../entities/review/api/useSubmissionReviews'
import type { Review } from '../../../entities/review/model/review'
import { downloadSubmissionAttachment } from '../../../entities/submission/api/submission-api'
import { useSubmissionHistory } from '../../../entities/submission/api/useSubmissionHistory'
import type {
  Submission,
  SubmissionAttachment,
} from '../../../entities/submission/model/submission'
import { getUserInitials } from '../../../entities/user/model/user'
import { useCurrentUser } from '../../../entities/user/api/useCurrentUser'
import { CommentThread } from '../../discussion/ui/CommentThread'
import { cn } from '../../../shared/lib/cn'
import panel from '../../../components/ui/PanelHeader.module.css'
import styles from './SubmissionHistory.module.css'

const dateTimeFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

export function SubmissionHistory({
  individual = false,
  assignmentId,
  discussionOnly = false,
}: {
  assignmentId: string
  discussionOnly?: boolean
  individual?: boolean
}) {
  const queryClient = useQueryClient()
  const historyQuery = useSubmissionHistory(assignmentId)
  const discussionQuery = useDiscussionMessages(assignmentId)
  const currentUserQuery = useCurrentUser()
  const submissions =
    historyQuery.data?.pages.flatMap(({ content }) => content) ?? []
  const [params] = useSearchParams()
  const targetId = params.get('submission')
  const targetFound = submissions.some(({ id }) => id === targetId)
  const { hasNextPage, fetchNextPage, isFetching, isError } = historyQuery
  useEffect(() => {
    if (targetId && !targetFound && hasNextPage && !isFetching && !isError) {
      void fetchNextPage()
    }
  }, [targetId, targetFound, hasNextPage, isFetching, isError, fetchNextPage])

  const reviews = useSubmissionReviews(
    submissions.map((submission) => submission.id),
  )
  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const messages =
    discussionQuery.data?.pages.flatMap(({ content }) => content) ?? []
  const commentMutation = useMutation({
    mutationFn: (payload: CreateDiscussionMessagePayload) =>
      createDiscussionMessage(assignmentId, payload),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: discussionKeys.assignment(assignmentId),
      }),
  })
  const editCommentMutation = useMutation({
    mutationFn: ({
      messageId,
      content,
    }: {
      messageId: string
      content: string
    }) => updateDiscussionMessage(messageId, { content }),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: discussionKeys.assignment(assignmentId),
      }),
  })

  const comment = (payload: CreateDiscussionMessagePayload) =>
    commentMutation.mutateAsync(payload).then(() => undefined)
  const editComment = (messageId: string, content: string) =>
    editCommentMutation
      .mutateAsync({ messageId, content })
      .then(() => undefined)

  const download = async (attachment: SubmissionAttachment) => {
    setDownloadingId(attachment.id)
    try {
      await downloadSubmissionAttachment(attachment)
    } finally {
      setDownloadingId(null)
    }
  }

  const olderComments = discussionQuery.hasNextPage && (
    <Button
      disabled={discussionQuery.isFetchingNextPage}
      onClick={() => void discussionQuery.fetchNextPage()}
      size="small"
      variant="ghost"
    >
      {discussionQuery.isFetchingNextPage && (
        <LoaderCircle className={styles.spinner} size={15} />
      )}
      {discussionQuery.isFetchingNextPage
        ? 'Загружаем'
        : 'Показать ранние комментарии'}
    </Button>
  )

  return (
    <section className={styles.card}>
      <div hidden={discussionOnly}>
        <header className={panel.header}>
          <h2>История сдачи</h2>
        </header>
        {individual && (
          <p className={styles.numbering}>
            Нумерация попыток общая для всех участников этого задания в команде.
          </p>
        )}

        {historyQuery.isPending && <HistorySkeleton />}
        {targetId && !targetFound && !historyQuery.isPending && (
          <p className={styles.state} role="status">
            {isError
              ? 'Не удалось загрузить выбранную попытку'
              : hasNextPage
                ? 'Ищем выбранную попытку…'
                : 'Выбранная попытка недоступна'}
          </p>
        )}

        {historyQuery.isError && submissions.length === 0 && (
          <div className={styles.state} role="alert">
            <AlertCircle size={20} />
            <strong>Не удалось загрузить историю</strong>
            <Button
              onClick={() => void historyQuery.refetch()}
              size="small"
              variant="secondary"
            >
              <RefreshCw size={15} />
              Повторить
            </Button>
          </div>
        )}

        {!historyQuery.isPending &&
          !historyQuery.isError &&
          submissions.length === 0 && (
            <div className={styles.state}>
              <FileText size={20} />
              <strong>Попыток пока нет</strong>
              <span>Первая отправка появится здесь</span>
            </div>
          )}

        {submissions.length > 0 && (
          <div className={styles.timeline}>
            {submissions.map((submission) => {
              const reviewQuery = reviews.get(submission.id)
              return (
                <SubmissionItem
                  selected={submission.id === targetId}
                  downloadingId={downloadingId}
                  key={submission.id}
                  onDownload={download}
                  review={reviewQuery?.data}
                  reviewFailed={Boolean(reviewQuery?.isError)}
                  reviewPending={Boolean(reviewQuery?.isPending)}
                  submission={submission}
                  messages={messages}
                  commentPending={
                    commentMutation.isPending || editCommentMutation.isPending
                  }
                  currentUserId={currentUserQuery.data?.id}
                  onComment={comment}
                  onEditComment={editComment}
                />
              )
            })}
          </div>
        )}

        {historyQuery.hasNextPage && (
          <footer className={styles.footer}>
            <Button
              disabled={historyQuery.isFetchingNextPage}
              onClick={() => void historyQuery.fetchNextPage()}
              variant="secondary"
            >
              {historyQuery.isFetchingNextPage && (
                <LoaderCircle className={styles.spinner} size={16} />
              )}
              {historyQuery.isFetchingNextPage
                ? 'Загружаем'
                : 'Показать ранние попытки'}
            </Button>
          </footer>
        )}
        {olderComments && (
          <footer className={styles.footer}>{olderComments}</footer>
        )}
      </div>

      <div className={styles.generalDiscussion} hidden={!discussionOnly}>
        <header>
          <h3>Обсуждение задания</h3>
          <p>Общие вопросы, не относящиеся к отдельной попытке</p>
        </header>
        {discussionQuery.isPending && (
          <p role="status">Загружаем комментарии…</p>
        )}
        {discussionQuery.isError && (
          <div role="alert">
            Не удалось загрузить комментарии.{' '}
            <Button size="small" onClick={() => void discussionQuery.refetch()}>
              Повторить
            </Button>
          </div>
        )}
        <CommentThread
          actionLabel="Написать в обсуждение"
          label="Общие комментарии"
          messages={messages.filter(
            ({ submissionId, reviewId }) => !submissionId && !reviewId,
          )}
          pending={commentMutation.isPending || editCommentMutation.isPending}
          currentUserId={currentUserQuery.data?.id}
          onEdit={editComment}
          onSubmit={(content) => comment({ content })}
        />
        {olderComments}
      </div>
    </section>
  )
}

function SubmissionItem({
  selected,
  submission,
  review,
  reviewPending,
  reviewFailed,
  downloadingId,
  onDownload,
  messages,
  commentPending,
  currentUserId,
  onComment,
  onEditComment,
}: {
  submission: Submission
  selected: boolean
  review: Review | null | undefined
  reviewPending: boolean
  reviewFailed: boolean
  downloadingId: string | null
  onDownload: (attachment: SubmissionAttachment) => Promise<void>
  messages: DiscussionMessage[]
  commentPending: boolean
  currentUserId?: string
  onComment: (payload: CreateDiscussionMessagePayload) => Promise<void>
  onEditComment: (messageId: string, content: string) => Promise<void>
}) {
  const article = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!selected) return
    article.current?.focus({ preventScroll: true })
    article.current?.scrollIntoView({ block: 'center' })
  }, [selected])
  const submissionMessages = messages.filter(
    (message) =>
      message.submissionId === submission.id && message.reviewId === null,
  )
  const reviewMessages = review
    ? messages.filter((message) => message.reviewId === review.id)
    : []

  return (
    <article
      ref={article}
      tabIndex={selected ? -1 : undefined}
      aria-current={selected || undefined}
      className={styles.attempt}
    >
      <div className={styles.marker}>{submission.attemptNumber}</div>

      <div className={styles.attemptContent}>
        <header className={styles.attemptHeader}>
          <div className={styles.author}>
            <span>{getUserInitials(submission.submittedBy)}</span>
            <div>
              <strong>Попытка №{submission.attemptNumber}</strong>
              <small>
                {submission.submittedBy.displayName} ·{' '}
                {dateTimeFormatter.format(new Date(submission.submittedAt))}
              </small>
            </div>
          </div>
          {submission.late && (
            <span className={styles.lateBadge}>
              <ClockAlert size={14} />
              Сдано с опозданием
            </span>
          )}
        </header>

        {submission.content && (
          <p className={styles.content}>{submission.content}</p>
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

        <CommentThread
          actionLabel="Прокомментировать попытку"
          label="Комментарии к попытке"
          messages={submissionMessages}
          pending={commentPending}
          currentUserId={currentUserId}
          onEdit={onEditComment}
          onSubmit={(content) =>
            onComment({ content, submissionId: submission.id })
          }
        />

        {review ? (
          <section
            className={cn(
              styles.reviewBranch,
              review.decision === 'ACCEPTED'
                ? styles.acceptedBranch
                : styles.revisionBranch,
            )}
          >
            <ReviewResult
              failed={reviewFailed}
              pending={reviewPending}
              review={review}
            />
            <CommentThread
              actionLabel={
                review.decision === 'ACCEPTED'
                  ? 'Ответить на решение'
                  : 'Ответить по доработке'
              }
              label={
                review.decision === 'ACCEPTED'
                  ? 'Обсуждение результата'
                  : 'Обсуждение доработки'
              }
              messages={reviewMessages}
              pending={commentPending}
              currentUserId={currentUserId}
              onEdit={onEditComment}
              onSubmit={(content) =>
                onComment({ content, reviewId: review.id })
              }
            />
          </section>
        ) : (
          <ReviewResult
            failed={reviewFailed}
            pending={reviewPending}
            review={review}
          />
        )}
      </div>
    </article>
  )
}

function ReviewResult({
  review,
  pending,
  failed,
}: {
  review: Review | null | undefined
  pending: boolean
  failed: boolean
}) {
  if (pending) {
    return (
      <div className={styles.reviewPending}>
        <LoaderCircle className={styles.spinner} size={15} />
        Загружаем результат проверки
      </div>
    )
  }

  if (failed) {
    return (
      <div className={styles.reviewPending}>
        <AlertCircle size={15} />
        Результат проверки недоступен
      </div>
    )
  }

  if (!review) {
    return (
      <div className={styles.reviewPending}>
        <MessageSquareText size={15} />
        Ожидает проверки
      </div>
    )
  }

  const accepted = review.decision === 'ACCEPTED'

  return (
    <div
      className={cn(
        styles.review,
        accepted ? styles.accepted : styles.revision,
      )}
    >
      {accepted ? <CheckCircle2 size={18} /> : <RotateCcw size={18} />}
      <div>
        <strong>
          {accepted ? 'Результат принят' : 'Возвращено на доработку'}
        </strong>
        <span>
          {review.reviewer.displayName} ·{' '}
          {dateTimeFormatter.format(new Date(review.reviewedAt))}
        </span>
        {review.comment && <p>{review.comment}</p>}
      </div>
    </div>
  )
}

function HistorySkeleton() {
  return (
    <div className={styles.skeleton} aria-busy="true">
      <span />
      <span />
    </div>
  )
}

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} Б`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`
  return `${(bytes / 1024 / 1024).toFixed(1)} МБ`
}
