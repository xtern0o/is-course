import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  ChevronDown,
  LoaderCircle,
  Megaphone,
  Plus,
  Send,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../../components/ui/Button'
import { createAnnouncement } from '../../../entities/announcement/api/announcement-api'
import { announcementKeys } from '../../../entities/announcement/api/useTeamAnnouncements'
import type { Announcement } from '../../../entities/announcement/model/announcement'
import type { Assignment } from '../../../entities/assignment/model/assignment'
import styles from './TeamAnnouncementsPanel.module.css'

const dateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

interface TeamAnnouncementsPanelProps {
  teamId: string
  projectId: string
  announcements?: Announcement[]
  assignments?: Assignment[]
  canPublish: boolean
  pending: boolean
  failed: boolean
  hasMore: boolean
  loadingMore: boolean
  onLoadMore: () => void
  onRetry: () => void
}

export function TeamAnnouncementsPanel({
  teamId,
  projectId,
  announcements,
  assignments,
  canPublish,
  pending,
  failed,
  hasMore,
  loadingMore,
  onLoadMore,
  onRetry,
}: TeamAnnouncementsPanelProps) {
  const queryClient = useQueryClient()
  const [composing, setComposing] = useState(false)
  const [taskId, setTaskId] = useState('')
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const selectedTaskId = assignments?.some(
    (assignment) => assignment.task.id === taskId,
  )
    ? taskId
    : (assignments?.[0]?.task.id ?? '')

  const createMutation = useMutation({
    mutationFn: () =>
      createAnnouncement(selectedTaskId, {
        title: title.trim(),
        content: content.trim(),
      }),
    onSuccess: () => {
      setTitle('')
      setContent('')
      setComposing(false)
      void queryClient.invalidateQueries({
        queryKey: announcementKeys.team(teamId),
      })
    },
  })

  const taskTitles = new Map(
    assignments?.map((assignment) => [
      assignment.task.id,
      assignment.task.title,
    ]),
  )
  const submitDisabled =
    !selectedTaskId ||
    !title.trim() ||
    !content.trim() ||
    createMutation.isPending

  return (
    <section className={styles.section}>
      <header className={styles.header}>
        <div>
          <h2>Объявления</h2>
          <p>Важные сообщения по заданиям команды</p>
        </div>
        {canPublish && (
          <Button
            disabled={!assignments?.length}
            onClick={() => setComposing((current) => !current)}
            size="small"
            variant={composing ? 'ghost' : 'primary'}
          >
            {composing ? <X size={15} /> : <Plus size={15} />}
            {composing ? 'Закрыть' : 'Опубликовать'}
          </Button>
        )}
      </header>

      {canPublish && !assignments?.length && !pending && (
        <p className={styles.publishHint}>
          Объявление можно опубликовать после назначения задания команде
        </p>
      )}

      {composing && (
        <form
          className={styles.composer}
          onSubmit={(event) => {
            event.preventDefault()
            if (!submitDisabled) createMutation.mutate()
          }}
        >
          <label>
            <span>Задание</span>
            <select
              value={selectedTaskId}
              onChange={(event) => setTaskId(event.target.value)}
            >
              {assignments?.map((assignment) => (
                <option key={assignment.task.id} value={assignment.task.id}>
                  {assignment.task.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Заголовок</span>
            <input
              maxLength={255}
              placeholder="Что важно знать команде"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </label>
          <label className={styles.contentField}>
            <span>Сообщение</span>
            <textarea
              placeholder="Опишите изменение, решение или важную информацию"
              rows={5}
              value={content}
              onChange={(event) => setContent(event.target.value)}
            />
          </label>
          <div className={styles.composerActions}>
            <Button disabled={submitDisabled} type="submit" variant="primary">
              {createMutation.isPending ? (
                <LoaderCircle className={styles.spin} size={16} />
              ) : (
                <Send size={16} />
              )}
              Опубликовать
            </Button>
          </div>
        </form>
      )}

      {pending && <AnnouncementsSkeleton />}
      {failed && (
        <div className={styles.state} role="alert">
          <AlertCircle size={22} />
          <h3>Не удалось загрузить объявления</h3>
          <p>Повторите запрос через несколько секунд</p>
          <Button onClick={onRetry} variant="secondary">
            Повторить
          </Button>
        </div>
      )}
      {announcements?.length === 0 && !pending && !failed && (
        <div className={styles.state}>
          <Megaphone size={22} />
          <h3>Объявлений пока нет</h3>
          <p>Здесь появятся важные сообщения по заданиям команды</p>
        </div>
      )}
      {announcements && announcements.length > 0 && (
        <div className={styles.feed}>
          {announcements.map((announcement) => (
            <article className={styles.item} key={announcement.id}>
              <span className={styles.itemIcon} aria-hidden="true">
                <Megaphone size={17} />
              </span>
              <div className={styles.itemBody}>
                <div className={styles.itemHeading}>
                  <div>
                    <h3>{announcement.title}</h3>
                    <span>
                      {announcement.author.displayName} ·{' '}
                      {dateFormatter.format(new Date(announcement.createdAt))}
                    </span>
                  </div>
                  <Link
                    to={`/projects/${projectId}/tasks/${announcement.taskId}`}
                  >
                    {taskTitles.get(announcement.taskId) ?? 'Открыть задание'}
                  </Link>
                </div>
                <p>{announcement.content}</p>
              </div>
            </article>
          ))}
        </div>
      )}
      {hasMore && (
        <div className={styles.loadMore}>
          <Button disabled={loadingMore} onClick={onLoadMore} variant="ghost">
            {loadingMore ? (
              <LoaderCircle className={styles.spin} size={16} />
            ) : (
              <ChevronDown size={16} />
            )}
            Показать ещё
          </Button>
        </div>
      )}
    </section>
  )
}

function AnnouncementsSkeleton() {
  return (
    <div className={styles.skeleton} aria-busy="true">
      {Array.from({ length: 3 }, (_, index) => (
        <span key={index} />
      ))}
    </div>
  )
}
