import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Church as ChurchIcon, Edit3, Loader2, Plus, Search, ShieldCheck, Users } from 'lucide-react'
import { apiJson } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { ROLE_LABELS, type AdminUser, type Church, type ChurchRole } from '../types/auth'

interface AdminPanelProps {
  onBack: () => void
}

type Tab = 'users' | 'churches'

const inputClass =
  'w-full bg-zinc-950 border border-zinc-800 focus:border-emerald-500 rounded-xl px-3 py-2 text-sm outline-none transition'

export const AdminPanel: React.FC<AdminPanelProps> = ({ onBack }) => {
  const { user: me, refreshUser } = useAuth()
  const { themeConfig } = useTheme()
  const [tab, setTab] = useState<Tab>('users')
  const [users, setUsers] = useState<AdminUser[]>([])
  const [churches, setChurches] = useState<Church[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [editingUser, setEditingUser] = useState<AdminUser | 'new' | null>(null)
  const [editingChurch, setEditingChurch] = useState<Church | 'new' | null>(null)

  const load = useCallback(async () => {
    setError(null)
    try {
      const data = await apiJson<{ users: AdminUser[]; churches: Church[] }>('/api/admin')
      setUsers(data.users)
      setChurches(data.churches)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const churchName = useMemo(() => new Map(churches.map(c => [c.id, c.name])), [churches])

  const filteredUsers = users.filter(u => {
    const t = search.toLowerCase()
    return u.name.toLowerCase().includes(t) || u.username.toLowerCase().includes(t)
  })

  const afterSave = async () => {
    setEditingUser(null)
    setEditingChurch(null)
    await load()
    await refreshUser() // el superadmin ve todas las iglesias; refresca su selector
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-sans pb-16">
      <header className="border-b border-zinc-800/80 bg-zinc-900/60 backdrop-blur-md sticky top-0 z-20">
        <div className="max-w-4xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center gap-3">
          <button onClick={onBack} className="p-2 rounded-xl hover:bg-zinc-800 text-zinc-300 cursor-pointer" title="Volver">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <ShieldCheck className={`w-5 h-5 ${themeConfig.primaryText}`} />
          <h1 className="font-black text-base sm:text-lg text-white">Administración</h1>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-6">
            {(
              [
                ['users', 'Usuarios', Users, users.length],
                ['churches', 'Iglesias', ChurchIcon, churches.length]
              ] as const
            ).map(([key, label, Icon, count]) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={`pb-2 text-sm font-bold flex items-center gap-2 relative cursor-pointer ${
                  tab === key ? themeConfig.primaryText : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Icon className="w-4 h-4" />
                {label}
                <span className="text-xs opacity-60 font-mono">({count})</span>
                {tab === key && <span className={`absolute bottom-0 left-0 right-0 h-0.5 ${themeConfig.primaryBg} rounded-full`} />}
              </button>
            ))}
          </div>
          <button
            onClick={() => (tab === 'users' ? setEditingUser('new') : setEditingChurch('new'))}
            className={`px-3 py-2 ${themeConfig.primaryButton} text-xs font-bold rounded-xl shadow flex items-center gap-1.5 cursor-pointer`}
          >
            <Plus className="w-4 h-4" />
            {tab === 'users' ? 'Nuevo usuario' : 'Nueva iglesia'}
          </button>
        </div>

        {error && <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">{error}</p>}

        {loading ? (
          <div className="py-12 flex justify-center text-zinc-500">
            <Loader2 className="w-6 h-6 animate-spin" />
          </div>
        ) : tab === 'users' ? (
          <>
            <div className="relative border-b border-zinc-800/80 focus-within:border-emerald-500 pb-1">
              <Search className="w-4 h-4 text-zinc-500 absolute left-1 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Buscar por nombre o usuario..."
                className="w-full bg-transparent text-sm pl-8 py-2 outline-none"
              />
            </div>
            <div className="divide-y divide-zinc-800/60 border-y border-zinc-800/60">
              {filteredUsers.map(u => (
                <div key={u.id} className={`py-3 px-2 flex items-center justify-between gap-3 ${u.active ? '' : 'opacity-50'}`}>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-white truncate">{u.name || u.username}</span>
                      {u.isSuperadmin && (
                        <span className={`text-[10px] font-bold px-1.5 rounded-full border ${themeConfig.primaryBadge}`}>Superadmin</span>
                      )}
                      {!u.active && <span className="text-[10px] font-bold px-1.5 rounded-full border border-zinc-600 text-zinc-400">Inactivo</span>}
                    </div>
                    <p className="text-[11px] text-zinc-500 truncate">@{u.username}</p>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      {u.memberships.length === 0
                        ? u.isSuperadmin
                          ? 'Acceso a todas las iglesias'
                          : 'Sin iglesias asignadas'
                        : u.memberships.map(m => `${churchName.get(m.churchId) ?? '?'} (${ROLE_LABELS[m.role]})`).join(' · ')}
                    </p>
                  </div>
                  <button onClick={() => setEditingUser(u)} className="p-2 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg cursor-pointer" title="Editar usuario">
                    <Edit3 className="w-4 h-4" />
                  </button>
                </div>
              ))}
              {filteredUsers.length === 0 && <p className="py-6 text-center text-xs text-zinc-500">No hay usuarios.</p>}
            </div>
          </>
        ) : (
          <div className="divide-y divide-zinc-800/60 border-y border-zinc-800/60">
            {churches.map(c => {
              const count = users.filter(u => u.memberships.some(m => m.churchId === c.id)).length
              return (
                <div key={c.id} className="py-3 px-2 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-white truncate">{c.name}</p>
                    <p className="text-[11px] text-zinc-500">
                      {[c.city, `${count} ${count === 1 ? 'miembro' : 'miembros'}`].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <button onClick={() => setEditingChurch(c)} className="p-2 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg cursor-pointer" title="Editar iglesia">
                    <Edit3 className="w-4 h-4" />
                  </button>
                </div>
              )
            })}
            {churches.length === 0 && <p className="py-6 text-center text-xs text-zinc-500">No hay iglesias.</p>}
          </div>
        )}
      </main>

      {editingUser && (
        <UserEditor
          user={editingUser === 'new' ? null : editingUser}
          churches={churches}
          isSelf={editingUser !== 'new' && editingUser.id === me?.id}
          onClose={() => setEditingUser(null)}
          onSaved={afterSave}
        />
      )}
      {editingChurch && (
        <ChurchEditor church={editingChurch === 'new' ? null : editingChurch} onClose={() => setEditingChurch(null)} onSaved={afterSave} />
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------

const ModalShell: React.FC<{ title: string; onClose: () => void; children: React.ReactNode; onSubmit: (e: React.FormEvent) => void }> = ({
  title,
  onClose,
  children,
  onSubmit
}) => (
  <div className="fixed inset-0 z-[60] bg-black/70 flex items-center justify-center px-4" onMouseDown={onClose}>
    <form
      onSubmit={onSubmit}
      onMouseDown={e => e.stopPropagation()}
      className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-3"
    >
      <h2 className="text-base font-bold text-white">{title}</h2>
      {children}
    </form>
  </div>
)

const UserEditor: React.FC<{
  user: AdminUser | null
  churches: Church[]
  isSelf: boolean
  onClose: () => void
  onSaved: () => void
}> = ({ user, churches, isSelf, onClose, onSaved }) => {
  const { themeConfig } = useTheme()
  const [name, setName] = useState(user?.name ?? '')
  const [username, setUsername] = useState(user?.username ?? '')
  const [password, setPassword] = useState('')
  const [isSuperadmin, setIsSuperadmin] = useState(user?.isSuperadmin ?? false)
  const [active, setActive] = useState(user?.active ?? true)
  const [roles, setRoles] = useState<Record<string, ChurchRole | ''>>(() =>
    Object.fromEntries((user?.memberships ?? []).map(m => [m.churchId, m.role]))
  )
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSaving(true)
    const memberships = Object.entries(roles)
      .filter(([, role]) => role)
      .map(([churchId, role]) => ({ churchId, role }))
    try {
      if (!user) {
        await apiJson('/api/admin', {
          method: 'POST',
          body: JSON.stringify({ action: 'createUser', name, username, password, isSuperadmin, memberships })
        })
      } else {
        await apiJson('/api/admin', {
          method: 'POST',
          body: JSON.stringify({
            action: 'updateUser',
            id: user.id,
            name,
            username,
            active,
            isSuperadmin,
            ...(password ? { password } : {})
          })
        })
        await apiJson('/api/admin', {
          method: 'POST',
          body: JSON.stringify({ action: 'setMemberships', userId: user.id, memberships })
        })
      }
      onSaved()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <ModalShell title={user ? 'Editar usuario' : 'Nuevo usuario'} onClose={onClose} onSubmit={submit}>
      <input placeholder="Nombre" value={name} onChange={e => setName(e.target.value)} className={inputClass} />
      <input placeholder="Nombre de usuario (ej. juan.perez)" required autoCapitalize="none" autoCorrect="off" spellCheck={false} pattern="[a-z0-9._\-]{3,32}" title="3 a 32 caracteres: minúsculas, números, punto, guion o guion bajo" value={username} onChange={e => setUsername(e.target.value.toLowerCase().replace(/\s/g, ''))} className={inputClass} />
      <input
        type="password"
        autoComplete="new-password"
        placeholder={user ? 'Restablecer contraseña (vacío = no cambiar)' : 'Contraseña temporal (mín. 8)'}
        required={!user}
        minLength={8}
        value={password}
        onChange={e => setPassword(e.target.value)}
        className={inputClass}
      />

      <p className="text-[11px] text-zinc-500 -mt-1">El usuario deberá cambiarla en su siguiente inicio de sesión.</p>

      <div className="space-y-1.5 pt-1">
        <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">Acceso por iglesia</p>
        {churches.length === 0 && <p className="text-xs text-zinc-500">Primero crea una iglesia.</p>}
        {churches.map(c => (
          <div key={c.id} className="flex items-center justify-between gap-3 bg-zinc-950/60 border border-zinc-800 rounded-xl px-3 py-2">
            <span className="text-sm text-zinc-200 truncate">{c.name}</span>
            <select
              value={roles[c.id] ?? ''}
              disabled={isSuperadmin}
              onChange={e => setRoles(r => ({ ...r, [c.id]: e.target.value as ChurchRole | '' }))}
              className="bg-zinc-900 border border-zinc-700 rounded-lg px-2 py-1 text-xs outline-none disabled:opacity-50"
            >
              <option value="">Sin acceso</option>
              <option value="musico">Músico (solo lectura)</option>
              <option value="admin">Admin (edita)</option>
            </select>
          </div>
        ))}
      </div>

      <label className="flex items-center gap-2 text-sm text-zinc-300 pt-1">
        <input type="checkbox" checked={isSuperadmin} disabled={isSelf} onChange={e => setIsSuperadmin(e.target.checked)} />
        Superadministrador (acceso total)
      </label>
      {user && (
        <label className="flex items-center gap-2 text-sm text-zinc-300">
          <input type="checkbox" checked={active} disabled={isSelf} onChange={e => setActive(e.target.checked)} />
          Usuario activo (desmarca para bloquear el acceso)
        </label>
      )}

      {error && <p className="text-xs text-rose-400">{error}</p>}
      <div className="flex gap-2 pt-1">
        <button type="button" onClick={onClose} className="flex-1 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-xl text-sm font-bold cursor-pointer">
          Cancelar
        </button>
        <button type="submit" disabled={saving} className={`flex-1 py-2 ${themeConfig.primaryButton} rounded-xl text-sm font-bold cursor-pointer disabled:opacity-60`}>
          Guardar
        </button>
      </div>
    </ModalShell>
  )
}

const ChurchEditor: React.FC<{ church: Church | null; onClose: () => void; onSaved: () => void }> = ({ church, onClose, onSaved }) => {
  const { themeConfig } = useTheme()
  const [name, setName] = useState(church?.name ?? '')
  const [city, setCity] = useState(church?.city ?? '')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSaving(true)
    try {
      await apiJson('/api/admin', {
        method: 'POST',
        body: JSON.stringify(church ? { action: 'updateChurch', id: church.id, name, city } : { action: 'createChurch', name, city })
      })
      onSaved()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <ModalShell title={church ? 'Editar iglesia' : 'Nueva iglesia'} onClose={onClose} onSubmit={submit}>
      <input placeholder="Nombre (ej. Lampei Morelia)" required value={name} onChange={e => setName(e.target.value)} className={inputClass} />
      <input placeholder="Ciudad" value={city} onChange={e => setCity(e.target.value)} className={inputClass} />
      {error && <p className="text-xs text-rose-400">{error}</p>}
      <div className="flex gap-2 pt-1">
        <button type="button" onClick={onClose} className="flex-1 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-xl text-sm font-bold cursor-pointer">
          Cancelar
        </button>
        <button type="submit" disabled={saving} className={`flex-1 py-2 ${themeConfig.primaryButton} rounded-xl text-sm font-bold cursor-pointer disabled:opacity-60`}>
          Guardar
        </button>
      </div>
    </ModalShell>
  )
}
