// ============================================================================
// Auth session — client-side. Holds the Bearer token in localStorage and the
// resolved user. Drives admin guards + login redirect.
// ============================================================================

export interface SessionUser {
  id: string
  email: string
  name: string
  role: 'owner' | 'manager' | 'waiter' | 'kitchen'
  isActive: boolean
  createdAt: number
  updatedAt: number
}

const TOKEN_KEY = 'fulala_token'
const user = ref<SessionUser | null>(null)
const ready = ref(false)

export function useAuth() {
  async function fetchMe() {
    const token = localStorage.getItem(TOKEN_KEY)
    if (!token) {
      user.value = null
      ready.value = true
      return
    }
    try {
      const res = await $fetch<{ user: SessionUser }>('/api/auth/me', {
        headers: { Authorization: `Bearer ${token}` },
      })
      user.value = res.user
    } catch {
      localStorage.removeItem(TOKEN_KEY)
      user.value = null
    } finally {
      ready.value = true
    }
  }

  async function login(email: string, password: string) {
    const res = await $fetch<{ token: string; user: SessionUser }>('/api/auth/login', {
      method: 'POST',
      body: { email, password },
    })
    localStorage.setItem(TOKEN_KEY, res.token)
    user.value = res.user
    return res.user
  }

  async function logout() {
    const token = localStorage.getItem(TOKEN_KEY)
    if (token) {
      try {
        await $fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        })
      } catch {
        /* ignore */
      }
    }
    localStorage.removeItem(TOKEN_KEY)
    user.value = null
  }

  function hasRole(min: SessionUser['role']): boolean {
    if (!user.value) return false
    const rank = { waiter: 1, kitchen: 2, manager: 3, owner: 4 }
    return rank[user.value.role] >= rank[min]
  }

  return {
    user: computed(() => user.value),
    ready: computed(() => ready.value),
    isAuthenticated: computed(() => !!user.value),
    login,
    logout,
    fetchMe,
    hasRole,
  }
}
