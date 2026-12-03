import { useMutation, useQueryClient } from '@tanstack/react-query'
import { LoaderCircle, MailPlus } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../../../components/ui/Button'
import { createTeamApplication } from '../../../entities/team-application/api/team-application-api'
import { teamApplicationKeys } from '../../../entities/team-application/api/useCurrentUserApplications'
import type { TeamApplication } from '../../../entities/team-application/model/team-application'
import { TeamApplicationStatusBadge } from '../../../entities/team-application/ui/TeamApplicationStatusBadge'
import styles from './TeamApplicationPanel.module.css'

export function TeamApplicationPanel({
  teamId,
  application,
  enabled,
  loading,
}: {
  teamId: string
  application?: TeamApplication
  enabled: boolean
  loading: boolean
}) {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [message, setMessage] = useState('')
  const mutation = useMutation({
    mutationFn: () => createTeamApplication(teamId, message.trim() || null),
    onSuccess: () => {
      setOpen(false)
      setMessage('')
      void queryClient.invalidateQueries({
        queryKey: teamApplicationKeys.currentUser(),
      })
    },
  })

  if (loading) return <div className={styles.skeleton} aria-busy="true" />

  if (application?.status === 'PENDING') {
    return (
      <section className={styles.panel}>
        <span className={styles.icon} aria-hidden="true">
          <MailPlus size={19} />
        </span>
        <div>
          <TeamApplicationStatusBadge status={application.status} />
          <h2>Заявка уже отправлена</h2>
          <p>Управляющий проекта рассмотрит её и сообщит решение</p>
          <div className={styles.submittedLetter}>
            <span>Ваше сопроводительное письмо</span>
            <p>{application.message || 'Письмо не добавлено'}</p>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className={styles.panel}>
      <span className={styles.icon} aria-hidden="true">
        <MailPlus size={19} />
      </span>
      <div className={styles.content}>
        {application && (
          <TeamApplicationStatusBadge status={application.status} />
        )}
        {application && (
          <div className={styles.submittedLetter}>
            <span>Ваше сопроводительное письмо</span>
            <p>{application.message || 'Письмо не добавлено'}</p>
          </div>
        )}
        <h2>
          {application?.status === 'REJECTED'
            ? 'Можно отправить новую заявку'
            : 'Хотите присоединиться к команде?'}
        </h2>
        <p>
          {application?.reviewComment ||
            (enabled
              ? 'Расскажите коротко, чем вы можете быть полезны команде'
              : 'Заявка станет доступна, когда проект активен и набор открыт')}
        </p>

        {open ? (
          <div className={styles.form}>
            <label>
              <span>Сопроводительное письмо</span>
              <textarea
                autoFocus
                placeholder="Опыт, интересы или причина, по которой вы хотите участвовать"
                rows={4}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
              />
            </label>
            <div className={styles.actions}>
              <Button onClick={() => setOpen(false)} variant="ghost">
                Отмена
              </Button>
              <Button
                disabled={mutation.isPending}
                onClick={() => mutation.mutate()}
                variant="primary"
              >
                {mutation.isPending ? (
                  <LoaderCircle className={styles.spinner} size={16} />
                ) : (
                  <MailPlus size={16} />
                )}
                {mutation.isPending ? 'Отправляем' : 'Отправить заявку'}
              </Button>
            </div>
          </div>
        ) : (
          <Button
            disabled={!enabled}
            onClick={() => setOpen(true)}
            variant="primary"
          >
            <MailPlus size={16} />
            Подать заявку
          </Button>
        )}
      </div>
    </section>
  )
}
