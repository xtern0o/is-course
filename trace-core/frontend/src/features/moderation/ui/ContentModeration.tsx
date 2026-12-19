import { LoaderCircle, ShieldBan, ShieldCheck, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Button } from '../../../components/ui/Button'
import type { ContentModeration } from '../../../entities/moderation/model/content-moderation'
import { cn } from '../../../shared/lib/cn'
import styles from './ContentModeration.module.css'

const dateTimeFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

export function ModerationTrigger({
  disabled,
  onClick,
}: {
  disabled: boolean
  onClick: () => void
}) {
  return (
    <button
      className={styles.openAction}
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      <ShieldBan size={13} />
      Скрыть содержимое
    </button>
  )
}

export function ModerationRestoreAction({
  pending,
  onRestore,
}: {
  pending: boolean
  onRestore: () => Promise<void>
}) {
  return (
    <Button
      disabled={pending}
      onClick={() => void onRestore().catch(() => undefined)}
      size="small"
      variant="secondary"
    >
      {pending ? (
        <LoaderCircle className={styles.spinner} size={14} />
      ) : (
        <ShieldCheck size={14} />
      )}
      Восстановить
    </Button>
  )
}

export function ModerationReasonForm({
  embedded = false,
  pending,
  onCancel,
  onSubmit,
}: {
  embedded?: boolean
  pending: boolean
  onCancel: () => void
  onSubmit: (reason: string) => Promise<void>
}) {
  const [reason, setReason] = useState('')

  const submit = async () => {
    const normalized = reason.trim()
    if (!normalized || pending) return
    try {
      await onSubmit(normalized)
      setReason('')
    } catch {
      // Ошибка отображается общим обработчиком API
    }
  }

  return (
    <div className={cn(styles.form, embedded && styles.formEmbedded)}>
      <label>
        Причина блокировки
        <textarea
          autoFocus
          maxLength={1000}
          onChange={(event) => setReason(event.target.value)}
          placeholder="Кратко объясните, почему содержимое скрыто"
          rows={3}
          value={reason}
        />
      </label>
      <div className={styles.actions}>
        <Button
          aria-label="Отменить блокировку"
          disabled={pending}
          onClick={() => {
            setReason('')
            onCancel()
          }}
          size="icon"
          variant="ghost"
        >
          <X size={15} />
        </Button>
        <Button
          disabled={!reason.trim() || pending}
          onClick={() => void submit()}
          size="small"
          variant="danger"
        >
          {pending && <LoaderCircle className={styles.spinner} size={14} />}
          Скрыть
        </Button>
      </div>
    </div>
  )
}

export function ModerationControl({
  moderation,
  pending,
  onChange,
}: {
  moderation: ContentModeration
  pending: boolean
  onChange: (blocked: boolean, reason: string | null) => Promise<void>
}) {
  const [expanded, setExpanded] = useState(false)

  if (moderation.status === 'BLOCKED') {
    return (
      <div className={styles.control}>
        <ModerationRestoreAction
          pending={pending}
          onRestore={() => onChange(false, null)}
        />
      </div>
    )
  }

  if (!expanded) {
    return (
      <div className={styles.control}>
        <ModerationTrigger
          disabled={pending}
          onClick={() => setExpanded(true)}
        />
      </div>
    )
  }

  return (
    <ModerationReasonForm
      pending={pending}
      onCancel={() => setExpanded(false)}
      onSubmit={async (reason) => {
        await onChange(true, reason)
        setExpanded(false)
      }}
    />
  )
}

export function ModerationNotice({
  action,
  embedded = false,
  moderation,
}: {
  action?: ReactNode
  embedded?: boolean
  moderation: ContentModeration
}) {
  if (moderation.status !== 'BLOCKED') return null

  return (
    <div
      className={cn(styles.notice, embedded && styles.noticeEmbedded)}
      role="status"
    >
      <ShieldBan size={17} />
      <strong>Содержимое скрыто администратором</strong>
      {action && <div className={styles.noticeAction}>{action}</div>}
      <p className={styles.noticeReason}>{moderation.reason}</p>
      {moderation.moderatedBy && moderation.moderatedAt && (
        <small>
          {moderation.moderatedBy.displayName} ·{' '}
          {dateTimeFormatter.format(new Date(moderation.moderatedAt))}
        </small>
      )}
    </div>
  )
}
