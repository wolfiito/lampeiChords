export type ChurchRole = 'admin' | 'musico'

export interface Membership {
  churchId: string
  churchName: string
  city: string
  role: ChurchRole
}

export interface SessionUser {
  id: string
  username: string
  name: string
  isSuperadmin: boolean
  /** Contraseña temporal asignada por el superadmin: debe cambiarla antes de usar la app */
  mustChangePassword: boolean
  memberships: Membership[]
}

export const ROLE_LABELS: Record<ChurchRole, string> = {
  admin: 'Admin',
  musico: 'Músico'
}

// Panel de superadmin
export interface AdminUser {
  id: string
  username: string
  name: string
  isSuperadmin: boolean
  active: boolean
  memberships: { churchId: string; role: ChurchRole }[]
}

export interface Church {
  id: string
  name: string
  city: string
}
