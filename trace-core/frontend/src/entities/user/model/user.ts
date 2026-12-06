export type UserRole = 'USER' | 'ADMIN'

export interface User {
  id: string
  username: string
  displayName: string
  email: string
  role: UserRole
  createdAt: string
}

export type UserSummary = Pick<User, 'id' | 'username' | 'displayName' | 'role'>

const roleLabels: Record<UserRole, string> = {
  USER: 'Пользователь',
  ADMIN: 'Администратор',
}

export function getUserRoleLabel(role: UserRole) {
  return roleLabels[role]
}

export function hasAnyRole(role: UserRole, allowedRoles: readonly UserRole[]) {
  return allowedRoles.includes(role)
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
