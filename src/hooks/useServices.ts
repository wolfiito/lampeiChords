import { useState, useEffect, useRef, useCallback } from 'react'
import type { ServiceItem } from '../types/service'
import { apiFetch } from '../lib/api'
import { SERVICES_CACHE_PREFIX } from '../context/AuthContext'

const ACTIVE_SERVICE_KEY = 'chords_active_service_id'

// Caché local separada por iglesia (cada iglesia tiene sus propios cultos/oraciones)
const storageKeyFor = (churchId: string | null) => `${SERVICES_CACHE_PREFIX}_${churchId ?? 'none'}`

function readCachedServices(churchId: string | null): ServiceItem[] {
  try {
    const stored = localStorage.getItem(storageKeyFor(churchId))
    if (stored) {
      const parsed = JSON.parse(stored)
      if (Array.isArray(parsed)) return parsed
    }
  } catch (e) {
    console.error('Error reading services from localStorage:', e)
  }
  return []
}

export function useServices(churchId: string | null, canEdit: boolean) {
  const [services, setServices] = useState<ServiceItem[]>(() => readCachedServices(churchId))
  const [loadedChurchId, setLoadedChurchId] = useState<string | null>(churchId)

  // Al cambiar de iglesia, cargar la caché de esa iglesia (ajuste de estado durante render)
  if (loadedChurchId !== churchId) {
    setLoadedChurchId(churchId)
    setServices(readCachedServices(churchId))
  }

  const [activeServiceId, setActiveServiceId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(ACTIVE_SERVICE_KEY) || null
    } catch {
      return null
    }
  })

  // Iglesia que se está consultando (evita mezclar respuestas si el usuario cambia de iglesia)
  const fetchingChurchRef = useRef<string | null>(null)
  const currentChurchRef = useRef<string | null>(churchId)
  useEffect(() => {
    currentChurchRef.current = churchId
  }, [churchId])

  // Persist services to localStorage
  useEffect(() => {
    if (!loadedChurchId) return
    try {
      localStorage.setItem(storageKeyFor(loadedChurchId), JSON.stringify(services))
    } catch (e) {
      console.error('Error saving services to localStorage:', e)
    }
  }, [services, loadedChurchId])

  // Persist active service id
  useEffect(() => {
    try {
      if (activeServiceId) {
        localStorage.setItem(ACTIVE_SERVICE_KEY, activeServiceId)
      } else {
        localStorage.removeItem(ACTIVE_SERVICE_KEY)
      }
    } catch {}
  }, [activeServiceId])

  // Sync with cloud (Neon API) in background
  const pullCloudServices = useCallback(async () => {
    if (!churchId || fetchingChurchRef.current === churchId) return
    fetchingChurchRef.current = churchId

    try {
      const res = await apiFetch('/api/services')
      if (!res.ok) return
      const data = await res.json()

      if (data.success && Array.isArray(data.services) && currentChurchRef.current === churchId) {
        setServices(prev => {
          // Merge by updated_at or include cloud services
          const map = new Map<string, ServiceItem>()
          data.services.forEach((s: ServiceItem) => map.set(s.id, s))
          // Solo lectura: la nube es la única fuente de verdad (no conservar copias locales)
          if (canEdit) prev.forEach(p => {
            const cloud = map.get(p.id)
            if (!cloud || p.updatedAt > cloud.updatedAt) {
              map.set(p.id, p)
            }
          })
          return Array.from(map.values()).sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.updatedAt - a.updatedAt)
        })
      }
    } catch {
      // Offline or network error - gracefully ignore
    } finally {
      if (fetchingChurchRef.current === churchId) fetchingChurchRef.current = null
    }
  }, [churchId, canEdit])

  // Initial cloud fetch
  useEffect(() => {
    pullCloudServices()
  }, [pullCloudServices])

  // Push service to cloud
  const pushServiceToCloud = async (service: ServiceItem) => {
    if (!canEdit) return
    try {
      await apiFetch('/api/services', {
        method: 'POST',
        body: JSON.stringify({ service })
      })
    } catch (e) {
      console.warn('Could not push service to cloud (offline):', e)
    }
  }

  // Save / Update service
  const saveService = (service: ServiceItem) => {
    if (!canEdit) return
    const updated: ServiceItem = {
      ...service,
      updatedAt: Date.now()
    }

    setServices(prev => {
      const exists = prev.some(s => s.id === updated.id)
      if (exists) {
        return prev.map(s => (s.id === updated.id ? updated : s))
      }
      return [updated, ...prev]
    })

    pushServiceToCloud(updated)
  }

  // Delete service
  const deleteService = async (id: string) => {
    if (!canEdit) return
    setServices(prev => prev.filter(s => s.id !== id))
    if (activeServiceId === id) {
      setActiveServiceId(null)
    }

    try {
      await apiFetch(`/api/services?id=${encodeURIComponent(id)}`, { method: 'DELETE' })
    } catch (e) {
      console.warn('Could not delete service from cloud (offline):', e)
    }
  }

  // Duplicate service
  const duplicateService = (id: string) => {
    const original = services.find(s => s.id === id)
    if (!original) return

    const newService: ServiceItem = {
      ...original,
      id: `service-${Date.now()}`,
      title: `${original.title} (Copia)`,
      createdAt: Date.now(),
      updatedAt: Date.now()
    }

    saveService(newService)
  }

  // Add song to service
  const addSongToService = (serviceId: string, songId: string) => {
    const service = services.find(s => s.id === serviceId)
    if (!service) return

    const updated: ServiceItem = {
      ...service,
      songIds: [...service.songIds, songId],
      updatedAt: Date.now()
    }
    saveService(updated)
  }

  // Remove song from service
  const removeSongFromService = (serviceId: string, songIndex: number) => {
    const service = services.find(s => s.id === serviceId)
    if (!service) return

    const updatedSongIds = [...service.songIds]
    updatedSongIds.splice(songIndex, 1)

    const updated: ServiceItem = {
      ...service,
      songIds: updatedSongIds,
      updatedAt: Date.now()
    }
    saveService(updated)
  }

  // Reorder songs in service
  const reorderSongsInService = (serviceId: string, newSongIds: string[]) => {
    const service = services.find(s => s.id === serviceId)
    if (!service) return

    const updated: ServiceItem = {
      ...service,
      songIds: newSongIds,
      updatedAt: Date.now()
    }
    saveService(updated)
  }

  const activeService = services.find(s => s.id === activeServiceId) || null

  return {
    services,
    activeService,
    activeServiceId,
    setActiveServiceId,
    saveService,
    deleteService,
    duplicateService,
    addSongToService,
    removeSongFromService,
    reorderSongsInService,
    refreshServices: pullCloudServices
  }
}
