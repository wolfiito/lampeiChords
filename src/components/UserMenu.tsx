import React, { useEffect, useRef, useState } from 'react'
import { ChevronDown, Church, KeyRound, LogOut, ShieldCheck, Check, UserCircle2 } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { ROLE_LABELS } from '../types/auth'
import { apiJson } from '../lib/api'

interface UserMenuProps {
  onOpenAdmin?: () => void
}

export const UserMenu: React.FC<UserMenuProps> = ({ onOpenAdmin }) => {
  const { user, activeChurch, setActiveChurchId, logout } = useAuth()
  const { themeConfig } = useTheme()
  const [isOpen, setIsOpen] = useState(false)
  const [isPasswordOpen, setIsPasswordOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!isOpen) return
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setIsOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setIsOpen(false)
    document.addEventListener('mousedown', onClick)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onClick)
      window.removeEventListener('keydown', onKey)
    }
  }, [isOpen])

  if (!user) return null

  const roleLabel = user.isSuperadmin ? 'Superadmin' : activeChurch ? ROLE_LABELS[activeChurch.role] : ''

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setIsOpen(o => !o)}
        title="Cuenta e iglesia"
        className="flex items-center gap-1.5 bg-zinc-900/90 hover:bg-zinc-800 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl border border-zinc-800 text-xs font-bold text-zinc-300 hover:text-white transition cursor-pointer select-none active:scale-95 shadow-sm max-w-[11rem] sm:max-w-[16rem]"
      >
        <Church className={`w-3.5 h-3.5 shrink-0 ${themeConfig.primaryText}`} />
        <span className="truncate">{activeChurch?.churchName || 'Sin iglesia'}</span>
        <ChevronDown className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-64 bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl z-50 overflow-hidden">
          <div className="px-4 py-3 border-b border-zinc-800">
            <div className="flex items-center gap-2">
              <UserCircle2 className="w-5 h-5 text-zinc-400 shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-bold text-white truncate">{user.name || user.username}</p>
                <p className="text-[11px] text-zinc-500 truncate">@{user.username}</p>
              </div>
            </div>
            {roleLabel && (
              <span className={`inline-block mt-2 text-[10px] font-bold px-2 py-0.5 rounded-full border ${themeConfig.primaryBadge}`}>
                {roleLabel}
              </span>
            )}
          </div>

          {user.memberships.length > 0 && (
            <div className="py-1 border-b border-zinc-800 max-h-56 overflow-y-auto">
              <p className="px-4 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500">Iglesia</p>
              {user.memberships.map(m => {
                const selected = m.churchId === activeChurch?.churchId
                return (
                  <button
                    key={m.churchId}
                    type="button"
                    onClick={() => {
                      setActiveChurchId(m.churchId)
                      setIsOpen(false)
                    }}
                    className="w-full px-4 py-2 text-left text-xs flex items-center justify-between gap-2 hover:bg-zinc-800 transition cursor-pointer"
                  >
                    <span className="min-w-0">
                      <span className={`block truncate font-semibold ${selected ? 'text-white' : 'text-zinc-300'}`}>
                        {m.churchName}
                      </span>
                      <span className="block text-[10px] text-zinc-500">
                        {[m.city, user.isSuperadmin ? null : ROLE_LABELS[m.role]].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                    {selected && <Check className={`w-4 h-4 shrink-0 ${themeConfig.primaryText}`} />}
                  </button>
                )
              })}
            </div>
          )}

          <div className="py-1">
            {user.isSuperadmin && onOpenAdmin && (
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false)
                  onOpenAdmin()
                }}
                className="w-full px-4 py-2 text-left text-xs font-semibold text-zinc-300 hover:text-white hover:bg-zinc-800 flex items-center gap-2 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" /> Administrar usuarios e iglesias
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setIsOpen(false)
                setIsPasswordOpen(true)
              }}
              className="w-full px-4 py-2 text-left text-xs font-semibold text-zinc-300 hover:text-white hover:bg-zinc-800 flex items-center gap-2 cursor-pointer"
            >
              <KeyRound className="w-4 h-4" /> Cambiar contraseña
            </button>
            <button
              type="button"
              onClick={() => {
                setIsOpen(false)
                logout()
              }}
              className="w-full px-4 py-2 text-left text-xs font-semibold text-rose-400 hover:bg-zinc-800 flex items-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" /> Cerrar sesión
            </button>
          </div>
        </div>
      )}

      {isPasswordOpen && <ChangePasswordModal onClose={() => setIsPasswordOpen(false)} />}
    </div>
  )
}

const ChangePasswordModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { themeConfig } = useTheme()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [saving, setSaving] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (newPassword !== confirmPassword) {
      setError('Las contraseñas nuevas no coinciden')
      return
    }
    setSaving(true)
    try {
      await apiJson('/api/auth', {
        method: 'POST',
        body: JSON.stringify({ action: 'changePassword', currentPassword, newPassword })
      })
      setDone(true)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  const inputClass =
    'w-full bg-zinc-950 border border-zinc-800 focus:border-emerald-500 rounded-xl px-3 py-2 text-sm outline-none transition'

  return (
    <div className="fixed inset-0 z-[60] bg-black/70 flex items-center justify-center px-4" onMouseDown={onClose}>
      <form
        onSubmit={submit}
        onMouseDown={e => e.stopPropagation()}
        className="w-full max-w-sm bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-3"
      >
        <h2 className="text-base font-bold text-white">Cambiar contraseña</h2>
        {done ? (
          <>
            <p className="text-sm text-zinc-300">Contraseña actualizada.</p>
            <button type="button" onClick={onClose} className={`w-full py-2 ${themeConfig.primaryButton} rounded-xl text-sm font-bold cursor-pointer`}>
              Cerrar
            </button>
          </>
        ) : (
          <>
            <input type="password" placeholder="Contraseña actual" autoComplete="current-password" required value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} className={inputClass} />
            <input type="password" placeholder="Nueva contraseña (mín. 8)" autoComplete="new-password" required minLength={8} value={newPassword} onChange={e => setNewPassword(e.target.value)} className={inputClass} />
            <input type="password" placeholder="Confirmar nueva contraseña" autoComplete="new-password" required value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} className={inputClass} />
            {error && <p className="text-xs text-rose-400">{error}</p>}
            <div className="flex gap-2 pt-1">
              <button type="button" onClick={onClose} className="flex-1 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-xl text-sm font-bold cursor-pointer">
                Cancelar
              </button>
              <button type="submit" disabled={saving} className={`flex-1 py-2 ${themeConfig.primaryButton} rounded-xl text-sm font-bold cursor-pointer disabled:opacity-60`}>
                Guardar
              </button>
            </div>
          </>
        )}
      </form>
    </div>
  )
}
