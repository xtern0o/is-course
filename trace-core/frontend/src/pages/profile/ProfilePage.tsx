import {
  AtSign,
  CalendarDays,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  UserRound,
} from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { useCurrentUser } from '../../entities/user/api/useCurrentUser'
import {
  getUserInitials,
  getUserRoleLabel,
} from '../../entities/user/model/user'
import { useAuth } from '../../features/auth/model/useAuth'
import { cn } from '../../shared/lib/cn'
import styles from './ProfilePage.module.css'

const dateFormatter = new Intl.DateTimeFormat('ru-RU', {
  dateStyle: 'long',
})

export function ProfilePage() {
  const {
    data: user,
    isPending,
    isFetching,
    isError,
    refetch,
  } = useCurrentUser()
  const { logout, refreshSession } = useAuth()

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1>Профиль</h1>
          <p>Данные аккаунта и роль в системе</p>
        </div>
        <div className={styles.headerActions}>
          <Button
            variant="secondary"
            disabled={isFetching}
            onClick={() => void refreshSession()}
          >
            <RefreshCw
              className={cn(isFetching && styles.spinning)}
              size={16}
            />
            Обновить
          </Button>
          <Button variant="secondary" onClick={() => void logout()}>
            <LogOut size={17} />
            Выйти
          </Button>
        </div>
      </header>

      {isPending && <ProfileSkeleton />}

      {isError && !user && (
        <section className={styles.error} role="alert">
          <h2>Не удалось загрузить профиль</h2>
          <p>Проверьте доступность backend и повторите запрос</p>
          <Button variant="secondary" onClick={() => void refetch()}>
            Повторить
          </Button>
        </section>
      )}

      {user && (
        <section className={styles.card}>
          <div className={styles.identity}>
            <div className={styles.avatar} aria-hidden="true">
              {getUserInitials(user)}
            </div>
            <div className={styles.identityText}>
              <h2>{user.displayName}</h2>
              <p>@{user.username}</p>
            </div>
            <span
              className={cn(
                styles.role,
                user.role === 'ADMIN' && styles.adminRole,
              )}
            >
              {user.role === 'ADMIN' && <ShieldCheck size={15} />}
              {getUserRoleLabel(user.role)}
            </span>
          </div>

          <dl className={styles.details}>
            <ProfileField
              icon={AtSign}
              label="Username"
              value={user.username}
            />
            <ProfileField
              icon={UserRound}
              label="Отображаемое имя"
              value={user.displayName}
            />
            <ProfileField icon={Mail} label="Email" value={user.email} />
            <ProfileField
              icon={ShieldCheck}
              label="Системная роль"
              value={getUserRoleLabel(user.role)}
            />
            <ProfileField
              icon={CalendarDays}
              label="Дата регистрации"
              value={dateFormatter.format(new Date(user.createdAt))}
            />
          </dl>
        </section>
      )}
    </div>
  )
}

interface ProfileFieldProps {
  icon: typeof UserRound
  label: string
  value: string
}

function ProfileField({ icon: Icon, label, value }: ProfileFieldProps) {
  return (
    <div className={styles.field}>
      <dt>
        <Icon size={17} aria-hidden="true" />
        {label}
      </dt>
      <dd>{value}</dd>
    </div>
  )
}

function ProfileSkeleton() {
  return (
    <section
      className={styles.card}
      aria-busy="true"
      aria-label="Загрузка профиля"
    >
      <div className={styles.identity}>
        <div className={styles.skeletonAvatar} />
        <div className={styles.skeletonIdentity}>
          <span />
          <span />
        </div>
      </div>
      <div className={styles.skeletonDetails}>
        {Array.from({ length: 5 }, (_, index) => (
          <span key={index} />
        ))}
      </div>
    </section>
  )
}
