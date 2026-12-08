import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ChurchRole, Membership, SessionUser } from '../types/auth'
import { apiJson, setApiChurchId, SESSION_EXPIRED_EVENT, PASSWORD_CHANGE_REQUIRED_EVENT } from '../lib/api'

// Copia local del usuario para que la app abra sin internet (p. ej. en el culto).
// No contiene contraseñas ni el token: la sesión real vive en una cookie httpOnly.
const USER_CACHE_KEY = 'chords_session_user_v1'
const ACTIVE_CHURCH_KEY = 'chords_active_church_id'
export const SERVICES_CACHE_PREFIX = 'chords_services_v1'

type AuthStatus = 'loading' | 'authenticated' | 'anonymous'

interface AuthContextType {
  status: AuthStatus
  user: SessionUser | null
  activeChurch: Membership | null
  setActiveChurchId: (id: string) => void
  role: ChurchRole | null
  /** Puede crear/editar canciones, cultos y oraciones en la iglesia activa */
  canEdit: boolean
  login: (username: string, password: string) => Promise<void>
  logout: () => Promise<void>
  refreshUser: () => Promise<void>
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

function readCachedUser(): SessionUser | null {
  try {
    const raw = localStorage.getItem(USER_CACHE_KEY)
    return raw ? (JSON.parse(raw) as SessionUser) : null
  } catch {
    return null
  }
}

function clearLocalSessionData() {
  try {
    localStorage.removeItem(USER_CACHE_KEY)
    localStorage.removeItem(ACTIVE_CHURCH_KEY)
    Object.keys(localStorage)
      .filter(k => k.startsWith(SERVICES_CACHE_PREFIX))
      .forEach(k => localStorage.removeItem(k))
  } catch {}
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<SessionUser | null>(readCachedUser)
  const [status, setStatus] = useState<AuthStatus>(() => (readCachedUser() ? 'authenticated' : 'loading'))
  const [preferredChurchId, setPreferredChurchId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(ACTIVE_CHURCH_KEY)
    } catch {
      return null
    }
  })

  const applyUser = useCallback((u: SessionUser | null) => {
    setUser(u)
    setStatus(u ? 'authenticated' : 'anonymous')
    try {
      if (u) localStorage.setItem(USER_CACHE_KEY, JSON.stringify(u))
    } catch {}
  }, [])

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch('/api/auth', { credentials: 'same-origin' })
      if (res.status === 401) {
        clearLocalSessionData()
        applyUser(null)
        return
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      applyUser(data.user)
    } catch {
      // Sin red: si hay usuario en caché seguimos con él; si no, mostramos login.
      setStatus(prev => (prev === 'loading' ? (readCachedUser() ? 'authenticated' : 'anonymous') : prev))
    }
  }, [applyUser])

  // Verifica la sesión al abrir y cuando vuelve la conexión
  useEffect(() => {
    refreshUser()
    window.addEventListener('online', refreshUser)
    return () => window.removeEventListener('online', refreshUser)
  }, [refreshUser])

  // Cualquier 401 de la API cierra la sesión local
  useEffect(() => {
    const onExpired = () => {
      clearLocalSessionData()
      applyUser(null)
    }
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired)
    window.addEventListener(PASSWORD_CHANGE_REQUIRED_EVENT, refreshUser)
    return () => {
      window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired)
      window.removeEventListener(PASSWORD_CHANGE_REQUIRED_EVENT, refreshUser)
    }
  }, [applyUser, refreshUser])

  const memberships = useMemo(() => user?.memberships ?? [], [user])
  const activeChurch =
    memberships.find(m => m.churchId === preferredChurchId) || memberships[0] || null

  // Se fija en render para que los hooks de datos ya lo usen en su primer fetch.
  setApiChurchId(activeChurch?.churchId ?? null)

  const setActiveChurchId = useCallback((id: string) => {
    setPreferredChurchId(id)
    try {
      localStorage.setItem(ACTIVE_CHURCH_KEY, id)
    } catch {}
  }, [])

  const login = useCallback(
    async (username: string, password: string) => {
      const data = await apiJson<{ user: SessionUser }>('/api/auth', {
        method: 'POST',
        body: JSON.stringify({ action: 'login', username, password })
      })
      applyUser(data.user)
    },
    [applyUser]
  )

  const logout = useCallback(async () => {
    try {
      await fetch('/api/auth', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'logout' })
      })
    } catch {}
    clearLocalSessionData()
    setPreferredChurchId(null)
    applyUser(null)
  }, [applyUser])

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      const data = await apiJson<{ user: SessionUser }>('/api/auth', {
        method: 'POST',
        body: JSON.stringify({ action: 'changePassword', currentPassword, newPassword })
      })
      applyUser(data.user)
    },
    [applyUser]
  )

  const role = activeChurch?.role ?? null
  const canEdit = Boolean(user?.isSuperadmin) || role === 'admin'

  return (
    <AuthContext.Provider
      value={{ status, user, activeChurch, setActiveChurchId, role, canEdit, login, logout, refreshUser, changePassword }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider')
  return ctx
}
