import { useMutation, useQueryClient } from '@tanstack/react-query'
import { LoaderCircle, MailPlus, Undo2 } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../../../components/ui/Button'
import {
  createTeamApplication,
  withdrawTeamApplication,
} from '../../../entities/team-application/api/team-application-api'
import { teamApplicationKeys } from '../../../entities/team-application/api/useCurrentUserApplications'
import type { TeamApplication } from '../../../entities/team-application/model/team-application'
import { ApplicationTextBlock } from '../../../entities/team-application/ui/ApplicationTextBlock'
import { TeamApplicationStatusBadge } from '../../../entities/team-application/ui/TeamApplicationStatusBadge'
import { TeamRecruitmentBadge } from '../../../entities/team/ui/TeamRecruitmentBadge'
import styles from './TeamApplicationPanel.module.css'

export function TeamApplicationPanel({
  teamId,
  application,
  enabled,
  loading,
  recruitmentOpen,
}: {
  teamId: string
  application?: TeamApplication
  enabled: boolean
  loading: boolean
  recruitmentOpen: boolean
}) {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [message, setMessage] = useState('')
  const [confirmWithdraw, setConfirmWithdraw] = useState(false)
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
  const withdrawMutation = useMutation({
    mutationFn: (applicationId: string) =>
      withdrawTeamApplication(applicationId),
    onSuccess: () => {
      setConfirmWithdraw(false)
      void queryClient.invalidateQueries({
        queryKey: teamApplicationKeys.all,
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
        <div className={styles.content}>
          <div className={styles.badges}>
            <TeamRecruitmentBadge open={recruitmentOpen} />
            <TeamApplicationStatusBadge status={application.status} />
          </div>
          <h2>Заявка уже отправлена</h2>
          <p>Управляющий проекта рассмотрит её и сообщит решение</p>
          <ApplicationTextBlock
            kind="letter"
            text={application.message || 'Письмо не добавлено'}
          />
          <Button
            disabled={withdrawMutation.isPending}
            onClick={() => {
              if (!confirmWithdraw) {
                setConfirmWithdraw(true)
                return
              }
              withdrawMutation.mutate(application.id)
            }}
            variant={confirmWithdraw ? 'danger' : 'secondary'}
          >
            {withdrawMutation.isPending ? (
              <LoaderCircle className={styles.spinner} size={16} />
            ) : (
              <Undo2 size={16} />
            )}
            {withdrawMutation.isPending
              ? 'Отзываем'
              : confirmWithdraw
                ? 'Подтвердить отзыв'
                : 'Отозвать заявку'}
          </Button>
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
        <div className={styles.badges}>
          <TeamRecruitmentBadge open={recruitmentOpen} />
          {application && (
            <TeamApplicationStatusBadge status={application.status} />
          )}
        </div>
        {application && (
          <ApplicationTextBlock
            className={styles.applicationText}
            kind="letter"
            text={application.message || 'Письмо не добавлено'}
          />
        )}
        {application?.reviewComment && (
          <ApplicationTextBlock
            className={styles.applicationText}
            kind="review"
            text={application.reviewComment}
          />
        )}
        <h2>
          {application?.status === 'REJECTED'
            ? 'Можно отправить новую заявку'
            : recruitmentOpen
              ? 'Присоединиться к команде'
              : 'Набор в команду закрыт'}
        </h2>
        <p>
          {enabled
            ? 'Расскажите коротко, чем вы можете быть полезны команде'
            : 'Заявка станет доступна, когда проект активен и набор открыт'}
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
