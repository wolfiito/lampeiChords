import React, { useState } from 'react'
import { LogIn, Loader2 } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'

export const LoginScreen: React.FC = () => {
  const { login } = useAuth()
  const { themeConfig } = useTheme()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setIsSubmitting(true)
    try {
      await login(username, password)
    } catch (err) {
      setError(
        navigator.onLine
          ? (err as Error).message || 'No se pudo iniciar sesión'
          : 'Sin conexión. Necesitas internet para iniciar sesión la primera vez.'
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center px-4 font-sans">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm bg-zinc-900/60 border border-zinc-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-5"
      >
        <div className="flex flex-col items-center gap-2 text-center">
          <img src="/logo.png" alt="Logo Lampei" className="h-14 w-auto object-contain" />
          <h1 className="font-black text-2xl tracking-tight text-white">
            chords<span className={themeConfig.primaryText}>Lampei</span>
          </h1>
          <p className="text-xs text-zinc-400">Inicia sesión para ver el repertorio de tu iglesia</p>
        </div>

        <label className="block space-y-1.5">
          <span className="text-xs font-semibold text-zinc-400">Usuario</span>
          <input
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
            value={username}
            onChange={e => setUsername(e.target.value)}
            className="w-full bg-zinc-950 border border-zinc-800 focus:border-emerald-500 rounded-xl px-3 py-2.5 text-sm outline-none transition"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-semibold text-zinc-400">Contraseña</span>
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={e => setPassword(e.target.value)}
            className="w-full bg-zinc-950 border border-zinc-800 focus:border-emerald-500 rounded-xl px-3 py-2.5 text-sm outline-none transition"
          />
        </label>

        {error && (
          <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/30 rounded-xl px-3 py-2">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className={`w-full py-2.5 ${themeConfig.primaryButton} rounded-xl text-sm font-bold shadow-lg transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60`}
        >
          {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
          <span>Entrar</span>
        </button>

        <p className="text-[11px] text-center text-zinc-500">
          ¿No tienes cuenta? Pídele acceso al administrador.
        </p>
      </form>
    </div>
  )
}
