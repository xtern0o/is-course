export type UserRole = 'STUDENT' | 'TEACHER' | 'ADMIN'

export interface User {
  id: string
  username: string
  displayName: string
  email: string
  role: UserRole
  createdAt: string
}

const roleLabels: Record<UserRole, string> = {
  STUDENT: 'Студент',
  TEACHER: 'Преподаватель',
  ADMIN: 'Администратор',
}

export function getUserRoleLabel(role: UserRole) {
  return roleLabels[role]
}

export function getUserInitials(user: Pick<User, 'displayName' | 'username'>) {
  const initials = user.displayName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')

  return (initials || user.username.slice(0, 2)).toUpperCase()
}
