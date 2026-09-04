// ============================================================================
// Game store — XP, levels, streaks, achievements. Per-user when authenticated,
// local guest mode for anonymous browsing.
// ============================================================================

import { ACHIEVEMENTS, evaluateAchievements, levelForXp, xpForOrder } from '~/utils/game.ts'
import type { GameProfile } from '~/utils/types.ts'

interface Toast {
  id: number
  kind: 'level_up' | 'achievement'
  title: string
  icon: string
}

const profile = ref<GameProfile | null>(null)
const toasts = ref<Toast[]>([])
const loaded = ref(false)
let toastId = 0

export function useGame() {
  function initProfile() {
    const now = Date.now()
    profile.value = {
      id: 'guest_anon',
      kind: 'guest',
      xp: 0,
      level: 1,
      streak: 0,
      ordersPlaced: 0,
      achievements: [],
      createdAt: now,
      updatedAt: now,
    }
    loaded.value = true
  }

  function pushToast(t: Omit<Toast, 'id'>) {
    const id = ++toastId
    toasts.value.push({ ...t, id })
    setTimeout(() => dismissToast(id), 3500)
  }

  function dismissToast(id: number) {
    toasts.value = toasts.value.filter(t => t.id !== id)
  }

  // Load profile from server (authenticated) or local (guest)
  async function loadProfile() {
    const token = localStorage.getItem('fulala_token')
    if (!token) {
      initProfile()
      return
    }
    try {
      const res = await $fetch<{ profile: GameProfile }>('/api/game/profile', {
        headers: { Authorization: `Bearer ${token}` },
      })
      profile.value = res.profile
    } catch {
      // No profile yet or not authenticated — start fresh
      initProfile()
    } finally {
      loaded.value = true
    }
  }

  // Award XP for an order — server-authoritative when authenticated
  async function awardOrder(lineCount: number, spendTotal: number, categoriesTried: number) {
    const token = localStorage.getItem('fulala_token')

    if (!token) {
      // Guest mode — local only
      if (!profile.value) initProfile()
      const prev = profile.value!
      const xpDelta = xpForOrder(lineCount)
      const xp = prev.xp + xpDelta
      const level = levelForXp(xp)
      const next: GameProfile = {
        ...prev,
        xp,
        level,
        streak: prev.streak + 1,
        ordersPlaced: prev.ordersPlaced + 1,
        updatedAt: Date.now(),
      }
      profile.value = next
      if (level > prev.level) pushToast({ kind: 'level_up', title: `Level ${level}!`, icon: '⚡' })
      const unlocked = evaluateAchievements(next, {
        type: 'order_placed',
        profileId: next.id,
        xpDelta,
        at: Date.now(),
        spendTotal,
        categoriesTried,
      })
      for (const a of unlocked) {
        next.achievements = [...next.achievements, a.id]
        pushToast({ kind: 'achievement', title: a.name, icon: a.icon })
      }
      profile.value = { ...next }
      return
    }

    // Authenticated — server handles it
    try {
      const res = await $fetch<{
        profile: GameProfile
        leveledUp: boolean
        newAchievements: { id: string; name: string; icon: string }[]
      }>('/api/game/award', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: { lineCount, spendTotal, categoriesTried },
      })
      profile.value = res.profile
      if (res.leveledUp)
        pushToast({ kind: 'level_up', title: `Level ${res.profile.level}!`, icon: '⚡' })
      for (const a of res.newAchievements) {
        pushToast({ kind: 'achievement', title: a.name, icon: a.icon })
      }
    } catch {
      // Fallback to local if server fails
      if (!profile.value) initProfile()
      const prev = profile.value!
      const xpDelta = xpForOrder(lineCount)
      const xp = prev.xp + xpDelta
      const level = levelForXp(xp)
      profile.value = {
        ...prev,
        xp,
        level,
        streak: prev.streak + 1,
        ordersPlaced: prev.ordersPlaced + 1,
        updatedAt: Date.now(),
      }
    }
  }

  return {
    profile: computed(() => profile.value),
    toasts: computed(() => toasts.value),
    loaded: computed(() => loaded.value),
    initProfile,
    loadProfile,
    awardOrder,
    dismissToast,
    ACHIEVEMENTS,
  }
}
