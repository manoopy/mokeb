export interface AppUser {
  id: number
  username: string
  displayName: string
  role: 'admin' | 'operator'
}

export interface AppSettings {
  id?: number
  mokebName: string
  logoDataUrl?: string | null
  activeEventId: number | null
}

export interface MokebEvent {
  id: number
  name: string
  year: string
  description?: string | null
  isLocked: boolean
  createdAt: number
}

export function useAppContext() {
  const user = useState<AppUser | null>('mokeb_user', () => null)
  const settings = useState<AppSettings | null>('mokeb_settings', () => null)
  const events = useState<MokebEvent[]>('mokeb_events', () => [])
  const loaded = useState<boolean>('mokeb_loaded', () => false)

  const activeEvent = computed(() => {
    const id = settings.value?.activeEventId
    return events.value.find((e) => e.id === id) ?? events.value[0] ?? null
  })

  const activeEventId = computed(() => activeEvent.value?.id ?? 1)
  const isAdmin = computed(() => user.value?.role === 'admin')
  const isEventLocked = computed(() => Boolean(activeEvent.value?.isLocked))

  async function refreshBootstrap() {
    const requestFetch = useRequestFetch()
    const data = await requestFetch<{
      user: AppUser | null
      settings: AppSettings | null
      events: MokebEvent[]
    }>('/api/bootstrap')
    user.value = data.user
    settings.value = data.settings
    events.value = data.events ?? []
    loaded.value = true
    return data
  }

  async function switchEvent(eventId: number) {
    await $fetch('/api/settings', {
      method: 'PUT',
      body: { activeEventId: eventId }
    })
    if (settings.value) {
      settings.value.activeEventId = eventId
    }
  }

  async function logout() {
    await $fetch('/api/auth/logout', { method: 'POST' })
    user.value = null
    events.value = []
    await navigateTo('/login')
  }

  return {
    user,
    settings,
    events,
    loaded,
    activeEvent,
    activeEventId,
    isAdmin,
    isEventLocked,
    refreshBootstrap,
    switchEvent,
    logout
  }
}
