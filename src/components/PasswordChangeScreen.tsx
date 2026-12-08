import React, { useState } from 'react'
import { KeyRound, Loader2 } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'

// Pantalla obligatoria cuando el usuario entra con una contraseña temporal
// (creada o restablecida por el superadmin). No se puede omitir; solo cerrar sesión.
export const PasswordChangeScreen: React.FC = () => {
  const { user, changePassword, logout } = useAuth()
  const { themeConfig } = useTheme()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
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
      await changePassword(currentPassword, newPassword)
    } catch (err) {
      setError(navigator.onLine ? (err as Error).message : 'Sin conexión. Conéctate a internet para continuar.')
    } finally {
      setSaving(false)
    }
  }

  const inputClass =
    'w-full bg-zinc-950 border border-zinc-800 focus:border-emerald-500 rounded-xl px-3 py-2.5 text-sm outline-none transition'

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center px-4 font-sans">
      <form
        onSubmit={submit}
        className="w-full max-w-sm bg-zinc-900/60 border border-zinc-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-4"
      >
        <div className="flex flex-col items-center gap-2 text-center">
          <KeyRound className={`w-10 h-10 ${themeConfig.primaryText}`} />
          <h1 className="font-black text-xl text-white">Crea tu contraseña</h1>
          <p className="text-xs text-zinc-400">
            Hola{user?.name ? ` ${user.name}` : ''}, tu contraseña actual es temporal. Elige una nueva para continuar.
          </p>
        </div>

        {/* Campo oculto para que el gestor de contraseñas asocie la nueva al usuario */}
        <input type="text" autoComplete="username" value={user?.username ?? ''} readOnly hidden />

        <input
          type="password"
          placeholder="Contraseña temporal"
          autoComplete="current-password"
          required
          value={currentPassword}
          onChange={e => setCurrentPassword(e.target.value)}
          className={inputClass}
        />
        <input
          type="password"
          placeholder="Nueva contraseña (mín. 8)"
          autoComplete="new-password"
          required
          minLength={8}
          value={newPassword}
          onChange={e => setNewPassword(e.target.value)}
          className={inputClass}
        />
        <input
          type="password"
          placeholder="Confirmar nueva contraseña"
          autoComplete="new-password"
          required
          value={confirmPassword}
          onChange={e => setConfirmPassword(e.target.value)}
          className={inputClass}
        />

        {error && (
          <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">{error}</p>
        )}

        <button
          type="submit"
          disabled={saving}
          className={`w-full py-2.5 ${themeConfig.primaryButton} rounded-xl text-sm font-bold shadow-lg transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60`}
        >
          {saving && <Loader2 className="w-4 h-4 animate-spin" />}
          Guardar y continuar
        </button>

        <button
          type="button"
          onClick={logout}
          className="w-full text-xs text-zinc-500 hover:text-zinc-300 cursor-pointer"
        >
          Cerrar sesión
        </button>
      </form>
    </div>
  )
}
