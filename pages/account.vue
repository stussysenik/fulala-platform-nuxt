<script setup lang="ts">
// ============================================================================
// Customer account — the public-facing loyalty profile. Sign in, sign up, or
// view your rewards. This is the customer's view into their Fulala journey —
// completely separate from the staff admin system.
// ============================================================================
import { ref } from 'vue'
import { useGame } from '~/composables/useGame.ts'
import { useLocale } from '~/composables/useLocale.ts'

definePageMeta({ layout: 'default' })

const game = useGame()
const _locale = useLocale()
const _router = useRouter()

type Mode = 'login' | 'signup' | 'profile'
const mode = ref<Mode>('login')

const email = ref('')
const password = ref('')
const name = ref('')
const confirmPassword = ref('')
const error = ref('')
const submitting = ref(false)

onMounted(async () => {
  await game.loadProfile()
  const token = localStorage.getItem('fulala_token')
  if (token) {
    try {
      await $fetch('/api/auth/me', { headers: { Authorization: `Bearer ${token}` } })
      mode.value = 'profile'
    } catch {
      mode.value = 'login'
    }
  }
})

async function _handleLogin() {
  if (submitting.value) return
  error.value = ''
  submitting.value = true
  try {
    const res = await $fetch<{ token: string }>('/api/auth/login', {
      method: 'POST',
      body: { email: email.value, password: password.value },
    })
    localStorage.setItem('fulala_token', res.token)
    await game.loadProfile()
    mode.value = 'profile'
  } catch {
    error.value = 'Invalid email or password'
  } finally {
    submitting.value = false
  }
}

async function _handleSignup() {
  if (submitting.value) return
  error.value = ''
  if (password.value.length < 8) {
    error.value = 'Password must be at least 8 characters'
    return
  }
  if (password.value !== confirmPassword.value) {
    error.value = "Passwords don't match"
    return
  }
  if (!name.value.trim()) {
    error.value = 'Name is required'
    return
  }
  submitting.value = true
  try {
    const res = await $fetch<{ token: string }>('/api/auth/register', {
      method: 'POST',
      body: {
        email: email.value,
        password: password.value,
        name: name.value.trim(),
        role: 'customer',
      },
    })
    localStorage.setItem('fulala_token', res.token)
    await game.loadProfile()
    mode.value = 'profile'
  } catch (e: unknown) {
    const msg = (e as { data?: { message?: string } })?.data?.message ?? 'Could not create account'
    error.value = msg
  } finally {
    submitting.value = false
  }
}

async function _handleLogout() {
  const token = localStorage.getItem('fulala_token')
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
  localStorage.removeItem('fulala_token')
  game.initProfile()
  mode.value = 'login'
  email.value = ''
  password.value = ''
}

const LEVEL_THRESHOLDS = [0, 100, 250, 500, 1000, 2000, 4000, 8000]
function xpForLevel(level: number): number {
  return LEVEL_THRESHOLDS[Math.min(level - 1, LEVEL_THRESHOLDS.length - 1)] ?? (level - 1) * 500
}
function _xpToNext(profile: { xp: number; level: number }): {
  current: number
  needed: number
  pct: number
} {
  const current = profile.xp - xpForLevel(profile.level)
  const needed = xpForLevel(profile.level + 1) - xpForLevel(profile.level)
  return { current, needed, pct: Math.min(100, Math.round((current / needed) * 100)) }
}
</script>

<template>
  <div class="account-page">
    <div class="account-card">
      <!-- Logo -->
      <div class="flex justify-center mb-4">
        <img src="/logo-round.jpg" alt="FULALA" class="h-14 w-14 rounded-full object-cover" />
      </div>

      <!-- LOGIN MODE -->
      <template v-if="mode === 'login'">
        <h1 class="title">Welcome back</h1>
        <p class="subtitle">Sign in to your Fulala account</p>

        <form @submit.prevent="handleLogin">
          <div v-if="error" class="error-msg">{{ error }}</div>

          <div class="field">
            <label for="email">Email</label>
            <input id="email" v-model="email" type="email" required autocomplete="username" placeholder="you@example.com" />
          </div>

          <div class="field">
            <label for="password">Password</label>
            <input id="password" v-model="password" type="password" required autocomplete="current-password" placeholder="••••••••" />
          </div>

          <button type="submit" class="submit-btn" :disabled="submitting">
            {{ submitting ? "Signing in…" : "Sign in" }}
          </button>
        </form>

        <p class="switch-mode">
          New to Fulala? <button class="link-btn" @click="mode = 'signup'">Create account</button>
        </p>
      </template>

      <!-- SIGNUP MODE -->
      <template v-else-if="mode === 'signup'">
        <h1 class="title">Join Fulala</h1>
        <p class="subtitle">Create an account to earn rewards</p>

        <form @submit.prevent="handleSignup">
          <div v-if="error" class="error-msg">{{ error }}</div>

          <div class="field">
            <label for="signup-name">Your name</label>
            <input id="signup-name" v-model="name" type="text" required placeholder="How should we call you?" />
          </div>

          <div class="field">
            <label for="signup-email">Email</label>
            <input id="signup-email" v-model="email" type="email" required autocomplete="username" placeholder="you@example.com" />
          </div>

          <div class="field">
            <label for="signup-password">Password</label>
            <input id="signup-password" v-model="password" type="password" required minlength="8" autocomplete="new-password" placeholder="Min 8 characters" />
          </div>

          <div class="field">
            <label for="signup-confirm">Confirm password</label>
            <input id="signup-confirm" v-model="confirmPassword" type="password" required autocomplete="new-password" placeholder="Repeat password" />
          </div>

          <button type="submit" class="submit-btn" :disabled="submitting">
            {{ submitting ? "Creating…" : "Create account" }}
          </button>
        </form>

        <p class="switch-mode">
          Already have an account? <button class="link-btn" @click="mode = 'login'">Sign in</button>
        </p>
      </template>

      <!-- PROFILE MODE -->
      <template v-else>
        <h1 class="title">Your Rewards</h1>
        <p class="subtitle">Your Fulala loyalty profile</p>

        <!-- Game card -->
        <div v-if="game.profile.value" class="game-card">
          <div class="game-header">
            <div class="level-badge">{{ game.profile.value.level }}</div>
            <div class="game-info">
              <div class="game-level">Level {{ game.profile.value.level }}</div>
              <div class="xp-bar">
                <div class="xp-fill" :style="{ width: `${xpToNext(game.profile.value).pct}%` }" />
              </div>
              <div class="xp-text">{{ xpToNext(game.profile.value).current }}/{{ xpToNext(game.profile.value).needed }} XP to next level</div>
            </div>
          </div>
          <div class="game-stats">
            <div class="stat"><span class="stat-num">{{ game.profile.value.ordersPlaced }}</span><span class="stat-label">Orders</span></div>
            <div class="stat"><span class="stat-num">🔥 {{ game.profile.value.streak }}</span><span class="stat-label">Streak</span></div>
            <div class="stat"><span class="stat-num">{{ game.profile.value.achievements.length }}</span><span class="stat-label">Badges</span></div>
          </div>
          <div v-if="game.profile.value.achievements.length" class="achievements">
            <div
              v-for="a in game.ACHIEVEMENTS.filter((a) => game.profile.value!.achievements.includes(a.id))"
              :key="a.id"
              class="achievement"
              :title="a.name"
            >
              {{ a.icon }}
            </div>
          </div>
        </div>

        <button class="submit-btn logout-btn" @click="handleLogout">Sign out</button>
      </template>
    </div>
  </div>
</template>

<style scoped>
.account-page {
  max-width: 420px;
  margin: 3rem auto;
  padding: 0 1rem;
}
.account-card {
  padding: 2.5rem;
  background: #fff;
  border-radius: 1rem;
  border: 1px solid var(--color-border);
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.06);
}
.title {
  font-size: 1.5rem;
  font-weight: 700;
  color: var(--color-text);
  text-align: center;
  margin: 0 0 0.25rem;
}
.subtitle {
  text-align: center;
  font-size: 0.875rem;
  color: var(--color-text-muted);
  margin: 0 0 1.5rem;
}
.error-msg {
  padding: 0.75rem;
  background: #FEF2F2;
  color: #DC2626;
  border-radius: 0.5rem;
  font-size: 0.875rem;
  margin-bottom: 1rem;
  text-align: center;
}
.field { margin-bottom: 1rem; }
.field label {
  display: block;
  font-size: 0.8125rem;
  font-weight: 500;
  color: var(--color-text);
  margin-bottom: 0.375rem;
}
.field input {
  width: 100%;
  padding: 0.625rem 0.75rem;
  border: 1px solid var(--color-border);
  border-radius: 0.5rem;
  font-size: 1rem;
  color: var(--color-text);
  background: #fff;
  transition: border-color 0.15s ease;
  box-sizing: border-box;
}
.field input:focus {
  outline: none;
  border-color: var(--color-fulala-red);
  box-shadow: 0 0 0 3px rgba(232, 54, 54, 0.1);
}
.submit-btn {
  width: 100%;
  padding: 0.75rem;
  background: var(--color-text);
  color: var(--color-surface);
  border: none;
  border-radius: 0.5rem;
  font-size: 0.9375rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.15s ease;
  margin-top: 0.5rem;
}
.submit-btn:hover { background: #1a1a1a; }
.submit-btn:disabled { opacity: 0.6; }
.switch-mode {
  text-align: center;
  font-size: 0.875rem;
  color: var(--color-text-muted);
  margin: 1.25rem 0 0;
}
.link-btn {
  background: none;
  border: none;
  color: var(--color-fulala-red);
  font-weight: 600;
  cursor: pointer;
  font-size: inherit;
  padding: 0;
}
.link-btn:hover { text-decoration: underline; }

/* Game card */
.game-card {
  background: linear-gradient(135deg, color-mix(in srgb, var(--color-fulala-red) 6%, #fff) 0%, #fff 100%);
  border: 1px solid var(--color-border);
  border-radius: 0.75rem;
  padding: 1rem;
  margin-bottom: 1rem;
}
.game-header {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 0.75rem;
}
.level-badge {
  width: 3rem;
  height: 3rem;
  border-radius: 50%;
  background: var(--color-fulala-red);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.25rem;
  font-weight: 800;
  flex-shrink: 0;
}
.game-info { flex: 1; min-width: 0; }
.game-level {
  font-weight: 700;
  font-size: 0.9rem;
  color: var(--color-text);
  margin-bottom: 0.25rem;
}
.xp-bar {
  height: 6px;
  border-radius: 999px;
  background: var(--color-border);
  overflow: hidden;
}
.xp-fill {
  height: 100%;
  background: var(--color-fulala-red);
  border-radius: 999px;
  transition: width 0.5s ease;
}
.xp-text {
  font-size: 0.7rem;
  color: var(--color-text-muted);
  margin-top: 0.2rem;
}
.game-stats {
  display: flex;
  gap: 1rem;
  padding-top: 0.5rem;
  border-top: 1px solid var(--color-border);
}
.stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  flex: 1;
}
.stat-num {
  font-weight: 700;
  font-size: 1rem;
  color: var(--color-text);
}
.stat-label {
  font-size: 0.65rem;
  color: var(--color-text-muted);
  text-transform: uppercase;
  letter-spacing: 0.03em;
}
.achievements {
  display: flex;
  gap: 0.35rem;
  margin-top: 0.5rem;
  flex-wrap: wrap;
}
.achievement {
  width: 2rem;
  height: 2rem;
  border-radius: 50%;
  background: #fff;
  border: 1px solid var(--color-fulala-red);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1rem;
}

.logout-btn {
  background: transparent;
  color: var(--color-text-muted);
  border: 1px solid var(--color-border);
}
.logout-btn:hover {
  background: #FAFAF8;
  color: var(--color-text);
}
</style>
