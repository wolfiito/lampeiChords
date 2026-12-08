// Cliente HTTP de la app: agrega la iglesia activa (X-Church-Id) y avisa cuando la sesión expira.
// La sesión viaja en una cookie httpOnly que el navegador envía sola (mismo dominio).

let activeChurchId: string | null = null

export function setApiChurchId(id: string | null) {
  activeChurchId = id
}

export const SESSION_EXPIRED_EVENT = 'chords:session-expired'
export const PASSWORD_CHANGE_REQUIRED_EVENT = 'chords:password-change-required'

export async function apiFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers)
  if (activeChurchId) headers.set('X-Church-Id', activeChurchId)
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')

  const res = await fetch(input, { ...init, headers, credentials: 'same-origin' })
  if (res.status === 401 && !input.startsWith('/api/auth')) {
    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))
  }
  if (res.status === 403 && !input.startsWith('/api/auth')) {
    // p. ej. el superadmin restableció la contraseña mientras la sesión seguía abierta
    const data = await res.clone().json().catch(() => null)
    if (data?.code === 'PASSWORD_CHANGE_REQUIRED') {
      window.dispatchEvent(new Event(PASSWORD_CHANGE_REQUIRED_EVENT))
    }
  }
  return res
}

// Helper para endpoints JSON que devuelven { error } en caso de fallo.
export async function apiJson<T>(input: string, init: RequestInit = {}): Promise<T> {
  const res = await apiFetch(input, init)
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Error ${res.status}`)
  }
  return data as T
}
