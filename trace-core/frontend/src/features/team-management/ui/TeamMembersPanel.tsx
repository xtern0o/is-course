import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  AlertCircle,
  Check,
  MoveRight,
  Plus,
  Search,
  Trash2,
  UserPlus,
  UsersRound,
  X,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Button } from '../../../components/ui/Button'
import {
  addTeamMember,
  moveTeamMember,
  removeTeamMember,
} from '../../../entities/team/api/team-api'
import {
  teamKeys,
  useProjectTeams,
} from '../../../entities/team/api/useProjectTeams'
import type { TeamSummary } from '../../../entities/team/model/team'
import { useUserSearch } from '../../../entities/user/api/useUserSearch'
import type { UserSummary } from '../../../entities/user/model/user'
import { UserSummaryRow } from '../../../entities/user/ui/UserSummaryRow'
import { cn } from '../../../shared/lib/cn'
import styles from './TeamMembersPanel.module.css'

interface TeamMembersPanelProps {
  members?: UserSummary[]
  pending: boolean
  failed: boolean
  manager: boolean
  editable: boolean
  teamId: string
  projectId: string
  demo: boolean
  demoProjectTeams?: TeamSummary[]
  demoCandidates?: UserSummary[]
  onDemoMembersChange: (
    change: (members: UserSummary[]) => UserSummary[],
  ) => void
  onRetry: () => void
}

export function TeamMembersPanel({
  members,
  pending,
  failed,
  manager,
  editable,
  teamId,
  projectId,
  demo,
  demoProjectTeams,
  demoCandidates = [],
  onDemoMembersChange,
  onRetry,
}: TeamMembersPanelProps) {
  const queryClient = useQueryClient()
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null)
  const [movingMember, setMovingMember] = useState<UserSummary | null>(null)
  const [targetTeamId, setTargetTeamId] = useState('')
  const searchQuery = useUserSearch(query, manager && editable && !demo)
  const projectTeamsQuery = useProjectTeams(
    projectId,
    manager && editable && !demo && Boolean(movingMember),
  )
  const projectTeams =
    demoProjectTeams ??
    projectTeamsQuery.data?.pages.flatMap(({ content }) => content)
  const normalizedQuery = query.trim().toLocaleLowerCase('ru-RU')
  const searchResults = (
    demo
      ? demoCandidates.filter(
          (user) =>
            normalizedQuery.length >= 2 &&
            `${user.displayName} ${user.username}`
              .toLocaleLowerCase('ru-RU')
              .includes(normalizedQuery),
        )
      : (searchQuery.data?.content ?? [])
  ).filter((user) => !members?.some(({ id }) => id === user.id))

  const refreshMembers = () =>
    queryClient.invalidateQueries({ queryKey: teamKeys.members(teamId) })

  const addMutation = useMutation({
    mutationFn: (userId: string) => addTeamMember(teamId, userId),
    onSuccess: () => {
      setQuery('')
      void refreshMembers()
    },
  })
  const removeMutation = useMutation({
    mutationFn: (userId: string) => removeTeamMember(teamId, userId),
    onSuccess: () => {
      setConfirmRemove(null)
      void refreshMembers()
    },
  })
  const moveMutation = useMutation({
    mutationFn: ({ userId, targetId }: { userId: string; targetId: string }) =>
      moveTeamMember(teamId, targetId, userId),
    onSuccess: (_, variables) => {
      setMovingMember(null)
      setTargetTeamId('')
      void refreshMembers()
      void queryClient.invalidateQueries({
        queryKey: teamKeys.members(variables.targetId),
      })
    },
  })

  const add = (user: UserSummary) => {
    if (demo) {
      onDemoMembersChange((current) => [...current, user])
      setQuery('')
      return
    }
    addMutation.mutate(user.id)
  }

  const remove = (userId: string) => {
    if (confirmRemove !== userId) {
      setConfirmRemove(userId)
      return
    }
    if (demo) {
      onDemoMembersChange((current) =>
        current.filter(({ id }) => id !== userId),
      )
      setConfirmRemove(null)
      return
    }
    removeMutation.mutate(userId)
  }

  const move = () => {
    if (!movingMember || !targetTeamId) return
    if (demo) {
      onDemoMembersChange((current) =>
        current.filter(({ id }) => id !== movingMember.id),
      )
      setMovingMember(null)
      setTargetTeamId('')
      return
    }
    moveMutation.mutate({ userId: movingMember.id, targetId: targetTeamId })
  }

  return (
    <section className={styles.section}>
      <header className={styles.header}>
        <div>
          <h2>Участники</h2>
          <p>Люди, которые работают в этой команде</p>
        </div>
        <div className={styles.headerActions}>
          {members && <span>{members.length}</span>}
          {manager && editable && (
            <Button
              onClick={() => setSearchOpen((current) => !current)}
              size="small"
              variant={searchOpen ? 'ghost' : 'secondary'}
            >
              {searchOpen ? <X size={15} /> : <UserPlus size={15} />}
              {searchOpen ? 'Закрыть' : 'Добавить участника'}
            </Button>
          )}
        </div>
      </header>

      {searchOpen && (
        <div className={styles.searchPanel}>
          <label>
            <Search size={16} />
            <input
              autoFocus
              placeholder="Имя или username, минимум 2 символа"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          {query.trim().length >= 2 && searchQuery.isPending && !demo && (
            <span className={styles.hint}>Ищем пользователей</span>
          )}
          {query.trim().length >= 2 &&
            searchResults.length === 0 &&
            (!searchQuery.isPending || demo) && (
              <span className={styles.hint}>Подходящих пользователей нет</span>
            )}
          {searchResults.length > 0 && (
            <div className={styles.searchResults}>
              {searchResults.map((user) => (
                <UserSummaryRow
                  key={user.id}
                  user={user}
                  actions={
                    <Button
                      disabled={addMutation.isPending}
                      onClick={() => add(user)}
                      size="small"
                      variant="secondary"
                    >
                      <Plus size={14} />
                      Добавить
                    </Button>
                  }
                />
              ))}
            </div>
          )}
        </div>
      )}

      {movingMember && (
        <div className={styles.movePanel}>
          <div>
            <strong>Переместить {movingMember.displayName}</strong>
            <span>Выберите другую команду этого проекта</span>
          </div>
          <select
            aria-label="Целевая команда"
            value={targetTeamId}
            onChange={(event) => setTargetTeamId(event.target.value)}
          >
            <option value="">Выберите команду</option>
            {projectTeams
              ?.filter(({ id }) => id !== teamId)
              .map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
          </select>
          <div className={styles.moveActions}>
            <Button
              onClick={() => setMovingMember(null)}
              size="small"
              variant="ghost"
            >
              Отмена
            </Button>
            <Button
              disabled={!targetTeamId || moveMutation.isPending}
              onClick={move}
              size="small"
              variant="primary"
            >
              <MoveRight size={14} />
              Переместить
            </Button>
          </div>
        </div>
      )}

      {pending && <RowsSkeleton />}
      {failed && (
        <State
          description="Повторите запрос через несколько секунд"
          icon={<AlertCircle size={22} />}
          title="Не удалось загрузить участников"
          onRetry={onRetry}
        />
      )}
      {members && members.length === 0 && (
        <State
          description="Участники появятся после добавления или принятия заявки"
          icon={<UsersRound size={22} />}
          title="В команде пока никого нет"
        />
      )}
      {members && members.length > 0 && (
        <div className={styles.rows}>
          {members.map((member) => (
            <UserSummaryRow
              key={member.id}
              user={member}
              actions={
                manager && editable ? (
                  <>
                    <Button
                      aria-label={`Переместить ${member.displayName}`}
                      onClick={() => {
                        setMovingMember(member)
                        setTargetTeamId('')
                      }}
                      size="icon"
                      title="Переместить"
                      variant="ghost"
                    >
                      <MoveRight size={15} />
                    </Button>
                    <Button
                      aria-label={`Удалить ${member.displayName}`}
                      className={cn(
                        styles.removeButton,
                        confirmRemove === member.id && styles.confirmRemove,
                      )}
                      disabled={removeMutation.isPending}
                      onClick={() => remove(member.id)}
                      size={confirmRemove === member.id ? 'small' : 'icon'}
                      title="Удалить из команды"
                      variant="ghost"
                    >
                      {confirmRemove === member.id ? (
                        <>
                          <Check size={14} />
                          Подтвердить
                        </>
                      ) : (
                        <Trash2 size={15} />
                      )}
                    </Button>
                  </>
                ) : undefined
              }
            />
          ))}
        </div>
      )}
    </section>
  )
}

function State({
  icon,
  title,
  description,
  onRetry,
}: {
  icon: ReactNode
  title: string
  description: string
  onRetry?: () => void
}) {
  return (
    <div className={styles.state} role={onRetry ? 'alert' : undefined}>
      {icon}
      <h3>{title}</h3>
      <p>{description}</p>
      {onRetry && (
        <Button onClick={onRetry} variant="secondary">
          Повторить
        </Button>
      )}
    </div>
  )
}

function RowsSkeleton() {
  return (
    <div className={styles.skeleton} aria-busy="true">
      {Array.from({ length: 4 }, (_, index) => (
        <span key={index} />
      ))}
    </div>
  )
}
