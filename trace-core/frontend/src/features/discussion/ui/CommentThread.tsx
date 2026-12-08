import {
  LoaderCircle,
  MessageSquarePlus,
  Pencil,
  Save,
  Send,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { Button } from '../../../components/ui/Button'
import type { DiscussionMessage } from '../../../entities/discussion/model/discussion-message'
import { getUserInitials } from '../../../entities/user/model/user'
import styles from './CommentThread.module.css'

const dateTimeFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

export function CommentThread({
  messages,
  pending,
  label = 'Комментарии',
  actionLabel = 'Прокомментировать',
  currentUserId,
  onEdit,
  onSubmit,
}: {
  messages: DiscussionMessage[]
  pending: boolean
  label?: string
  actionLabel?: string
  currentUserId?: string
  onEdit?: (messageId: string, content: string) => Promise<void>
  onSubmit: (content: string) => Promise<void>
}) {
  const [expanded, setExpanded] = useState(false)
  const [content, setContent] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editedContent, setEditedContent] = useState('')
  const orderedMessages = [...messages].reverse()

  const submit = async () => {
    const normalized = content.trim()
    if (!normalized || pending) return
    try {
      await onSubmit(normalized)
      setContent('')
      setExpanded(false)
    } catch {
      // Ошибка отображается общим обработчиком API
    }
  }

  const saveEdit = async () => {
    const normalized = editedContent.trim()
    if (!editingId || !normalized || pending || !onEdit) return
    try {
      await onEdit(editingId, normalized)
      setEditingId(null)
      setEditedContent('')
    } catch {
      // Ошибка отображается общим обработчиком API
    }
  }

  const cancelEdit = () => {
    setEditingId(null)
    setEditedContent('')
  }

  return (
    <section className={styles.thread}>
      {(messages.length > 0 || expanded) && (
        <header className={styles.heading}>
          <span>{label}</span>
          {messages.length > 0 && <small>{messages.length}</small>}
        </header>
      )}

      {orderedMessages.length > 0 && (
        <div className={styles.comments}>
          {orderedMessages.map((message) => {
            const editing = editingId === message.id
            const canEdit =
              Boolean(onEdit) && message.author.id === currentUserId

            return (
              <article className={styles.comment} key={message.id}>
                <span className={styles.avatar} aria-hidden="true">
                  {getUserInitials(message.author)}
                </span>
                <div className={styles.bubble}>
                  <header>
                    <strong>{message.author.displayName}</strong>
                    <span>@{message.author.username}</span>
                    <time dateTime={message.createdAt}>
                      {dateTimeFormatter.format(new Date(message.createdAt))}
                    </time>
                    {canEdit && !editing && (
                      <button
                        className={styles.editAction}
                        disabled={pending || editingId !== null}
                        onClick={() => {
                          setEditingId(message.id)
                          setEditedContent(message.content)
                        }}
                        type="button"
                      >
                        <Pencil size={12} />
                        Изменить
                      </button>
                    )}
                  </header>
                  {editing ? (
                    <div className={styles.editForm}>
                      <textarea
                        autoFocus
                        maxLength={10_000}
                        onChange={(event) =>
                          setEditedContent(event.target.value)
                        }
                        onKeyDown={(event) => {
                          if (
                            (event.ctrlKey || event.metaKey) &&
                            event.key === 'Enter'
                          ) {
                            event.preventDefault()
                            void saveEdit()
                          }
                          if (event.key === 'Escape') cancelEdit()
                        }}
                        rows={3}
                        value={editedContent}
                      />
                      <footer>
                        <Button
                          disabled={pending}
                          onClick={cancelEdit}
                          size="small"
                          type="button"
                          variant="ghost"
                        >
                          Отмена
                        </Button>
                        <Button
                          disabled={!editedContent.trim() || pending}
                          onClick={() => void saveEdit()}
                          size="small"
                          type="button"
                          variant="primary"
                        >
                          {pending ? (
                            <LoaderCircle className={styles.spinner} size={14} />
                          ) : (
                            <Save size={14} />
                          )}
                          Сохранить
                        </Button>
                      </footer>
                    </div>
                  ) : (
                    <p>{message.content}</p>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}

      {expanded ? (
        <div className={styles.composer}>
          <textarea
            autoFocus
            maxLength={10_000}
            onChange={(event) => setContent(event.target.value)}
            onKeyDown={(event) => {
              if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
                event.preventDefault()
                void submit()
              }
            }}
            placeholder="Оставьте комментарий"
            rows={3}
            value={content}
          />
          <footer>
            <span>Ctrl + Enter для отправки</span>
            <Button
              aria-label="Закрыть форму комментария"
              disabled={pending}
              onClick={() => {
                setExpanded(false)
                setContent('')
              }}
              size="icon"
              type="button"
              variant="ghost"
            >
              <X size={15} />
            </Button>
            <Button
              disabled={!content.trim() || pending}
              onClick={() => void submit()}
              size="small"
              type="button"
              variant="primary"
            >
              {pending ? (
                <LoaderCircle className={styles.spinner} size={15} />
              ) : (
                <Send size={15} />
              )}
              Отправить
            </Button>
          </footer>
        </div>
      ) : (
        <button
          className={styles.openComposer}
          onClick={() => setExpanded(true)}
          type="button"
        >
          <MessageSquarePlus size={15} />
          {actionLabel}
        </button>
      )}
    </section>
  )
}
