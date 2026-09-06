<script setup lang="ts">
// Staff login — the "unfold into the OS" entry point.
// The paper card extends to the right to reveal a language + help panel.
import { ref } from 'vue'
import { useAuth } from '~/composables/useAuth.ts'
import { useLocale } from '~/composables/useLocale.ts'
import type { Locale } from '~/utils/types.ts'

definePageMeta({ layout: 'minimal' })

const auth = useAuth()
const locale = useLocale()
const router = useRouter()

const email = ref('')
const password = ref('')
const error = ref('')
const submitting = ref(false)
const folded = ref(true)
const panelOpen = ref(false)

onMounted(async () => {
  setTimeout(() => {
    folded.value = false
  }, 100)
  // If already authenticated, skip login
  await auth.fetchMe()
  if (auth.isAuthenticated.value) router.push('/admin')
})

async function handleSubmit() {
  if (submitting.value) return
  error.value = ''
  submitting.value = true
  try {
    await auth.login(email.value, password.value)
    router.push('/admin')
  } catch {
    error.value = locale.t('admin.loginError')
  } finally {
    submitting.value = false
  }
}

const locales: { id: Locale; label: string }[] = [
  { id: 'en', label: 'EN' },
  { id: 'cs', label: 'Česky' },
  { id: 'zh', label: '中文' },
]

function pickLocale(l: Locale) {
  locale.setLocale(l)
}
</script>

<template>
  <div class="login-unfold">
    <div class="login-card" :class="{ 'login-card-unfolded': !folded, 'login-card-extended': panelOpen }">
      <!-- Main paper panel -->
      <div class="login-paper">
        <div class="login-corner-fold" />

        <div class="login-inner">
          <img src="/logo-round.jpg" alt="FULALA" class="login-logo" />
          <h1 class="login-title">Staff OS</h1>
          <p class="login-subtitle">FULALA command center</p>

          <form @submit.prevent="handleSubmit">
            <div v-if="error" class="login-error">{{ error }}</div>

            <div class="login-field">
              <label for="email">Email</label>
              <input id="email" v-model="email" type="email" required autocomplete="username" placeholder="you@fulala" />
            </div>

            <div class="login-field">
              <label for="password">Password</label>
              <input id="password" v-model="password" type="password" required autocomplete="current-password" placeholder="••••••••" />
            </div>

            <button type="submit" class="login-btn" :disabled="submitting">
              {{ submitting ? "…" : "Unfold →" }}
            </button>
          </form>
        </div>
      </div>

      <!-- Extend handle -->
      <button
        type="button"
        class="login-extend-handle"
        :aria-expanded="panelOpen"
        :aria-label="panelOpen ? 'Collapse panel' : 'Expand panel'"
        @click="panelOpen = !panelOpen"
      >
        <span class="login-extend-icon" :class="{ 'login-extend-icon-open': panelOpen }">‹</span>
      </button>

      <!-- Collapsible side panel: language + help -->
      <div class="login-panel" :class="{ 'login-panel-open': panelOpen }">
        <div class="login-panel-inner">
          <div class="login-panel-section">
            <span class="login-panel-label">{{ locale.t('admin.loginLanguage') }}</span>
            <div class="login-locale-btns">
              <button
                v-for="l in locales"
                :key="l.id"
                type="button"
                class="login-locale-btn"
                :class="{ 'login-locale-btn-active': locale.locale.value === l.id }"
                @click="pickLocale(l.id)"
              >
                {{ l.label }}
              </button>
            </div>
          </div>

          <div class="login-panel-section">
            <span class="login-panel-label">{{ locale.t('admin.loginHelp') }}</span>
            <p class="login-panel-text">{{ locale.t('admin.loginHelpText') }}</p>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.login-unfold {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  background: linear-gradient(135deg, #f8f6f0 0%, #f0ece4 50%, #ebe5db 100%);
}

/* The card is a flex row: paper + panel. */
.login-card {
  display: flex;
  align-items: stretch;
  position: relative;
  max-width: 360px;
  transition: max-width 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.login-card-extended {
  max-width: 680px;
}

.login-paper {
  width: 360px;
  min-height: 450px;
  flex-shrink: 0;
  background: #fff;
  border-radius: 0.5rem;
  box-shadow:
    0 1px 3px rgba(0, 0, 0, 0.04),
    0 8px 30px -8px rgba(0, 0, 0, 0.08),
    0 0 0 1px rgba(0, 0, 0, 0.03);
  position: relative;
  overflow: hidden;
  opacity: 0;
  transform: scale(0.85) rotateX(5deg);
  transform-origin: top center;
  transition: opacity 0.5s ease, transform 0.5s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.login-card-unfolded .login-paper {
  opacity: 1;
  transform: scale(1) rotateX(0deg);
}

.login-corner-fold {
  position: absolute;
  top: 0;
  right: 0;
  width: 3rem;
  height: 3rem;
  background: linear-gradient(135deg, transparent 50%, rgba(0, 0, 0, 0.03) 50%);
  clip-path: polygon(100% 0, 0 0, 100% 100%);
  transition: all 0.3s ease;
  z-index: 2;
}
.login-paper:hover .login-corner-fold {
  width: 3.5rem;
  height: 3.5rem;
}

.login-inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 2.25rem 2rem;
  min-height: 450px;
  box-sizing: border-box;
}

.login-logo {
  width: 3.5rem;
  height: 3.5rem;
  border-radius: 50%;
  object-fit: cover;
  margin-bottom: 0.75rem;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.08);
  animation: logo-breathe 3s ease-in-out infinite;
}
@keyframes logo-breathe {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.04); }
}

.login-title {
  font-size: 1.25rem;
  font-weight: 700;
  color: #2C2C2C;
  margin: 0;
}
.login-subtitle {
  font-size: 0.8rem;
  color: #6B6B6B;
  margin: 0.2rem 0 1.5rem;
}

.login-error {
  padding: 0.6rem;
  background: #FEF2F2;
  color: #DC2626;
  border-radius: 0.4rem;
  font-size: 0.8rem;
  margin-bottom: 0.75rem;
  width: 100%;
  text-align: center;
  box-sizing: border-box;
}

.login-field {
  width: 100%;
  margin-bottom: 0.85rem;
}
.login-field label {
  display: block;
  font-size: 0.75rem;
  font-weight: 600;
  color: #525252;
  margin-bottom: 0.3rem;
}
.login-field input {
  width: 100%;
  padding: 0.6rem 0.75rem;
  border: 1px solid #E8E8E4;
  border-radius: 0.5rem;
  font-size: 0.9rem;
  color: #2C2C2C;
  background: #FAFAF8;
  transition: all 0.15s ease;
  box-sizing: border-box;
}
.login-field input:focus {
  outline: none;
  border-color: #E83636;
  box-shadow: 0 0 0 3px rgba(232, 54, 54, 0.08);
  background: #fff;
}

.login-btn {
  width: 100%;
  padding: 0.7rem;
  background: #2C2C2C;
  color: #fff;
  border: none;
  border-radius: 0.5rem;
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
  margin-top: 0.25rem;
}
.login-btn:hover {
  background: #1a1a1a;
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}
.login-btn:disabled { opacity: 0.5; cursor: not-allowed; }

/* ── Extend handle (the fold tab on the right edge of the paper) ── */
.login-extend-handle {
  position: absolute;
  right: -1.25rem;
  top: 50%;
  transform: translateY(-50%);
  width: 1.5rem;
  height: 3.5rem;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #fff;
  border: 1px solid rgba(0, 0, 0, 0.06);
  border-left: none;
  border-radius: 0 0.5rem 0.5rem 0;
  box-shadow: 2px 0 8px -2px rgba(0, 0, 0, 0.06);
  cursor: pointer;
  padding: 0;
  z-index: 3;
  transition: right 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.login-extend-handle:hover {
  background: #fafaf8;
}
.login-card-extended .login-extend-handle {
  right: calc(340px + 220px - 1.25rem);
}
.login-extend-icon {
  font-size: 1.1rem;
  font-weight: 700;
  color: #9ca3af;
  line-height: 1;
  transition: transform 0.3s ease;
}
.login-extend-handle:hover .login-extend-icon { color: #525252; }
.login-extend-icon-open { transform: rotate(180deg); }

/* ── Collapsible side panel ── */
.login-panel {
  width: 0;
  flex-shrink: 0;
  overflow: hidden;
  background: #fafaf8;
  border-radius: 0 0.5rem 0.5rem 0;
  border-left: 1px solid rgba(0, 0, 0, 0.04);
  transition: width 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
  align-self: stretch;
}
.login-panel-open {
  width: 220px;
}
.login-panel-inner {
  width: 220px;
  height: 100%;
  padding: 2rem 1.25rem;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 2rem;
}

.login-panel-section {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}
.login-panel-label {
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: #9ca3af;
}
.login-panel-text {
  font-size: 0.78rem;
  line-height: 1.5;
  color: #6B6B6B;
  margin: 0;
}

.login-locale-btns {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}
.login-locale-btn {
  width: 100%;
  padding: 0.5rem 0.75rem;
  border: 1px solid #E8E8E4;
  border-radius: 0.4rem;
  background: #fff;
  font-size: 0.82rem;
  font-weight: 500;
  color: #525252;
  cursor: pointer;
  transition: all 0.15s ease;
  text-align: left;
}
.login-locale-btn:hover {
  border-color: #2C2C2C;
  color: #2C2C2C;
}
.login-locale-btn-active {
  border-color: #E83636;
  color: #E83636;
  background: rgba(232, 54, 54, 0.04);
}

/* ── Responsive: stack panel below the paper on narrow screens ── */
@media (max-width: 640px) {
  .login-card {
    flex-direction: column;
    max-width: 360px;
  }
  .login-card-extended {
    max-width: 360px;
  }
  .login-paper {
    width: 100%;
    aspect-ratio: auto;
    min-height: 420px;
    border-radius: 0.5rem 0.5rem 0 0;
  }
  .login-extend-handle {
    right: auto;
    top: auto;
    bottom: -1.25rem;
    left: 50%;
    transform: translateX(-50%);
    width: 3.5rem;
    height: 1.5rem;
    border: 1px solid rgba(0, 0, 0, 0.06);
    border-top: none;
    border-radius: 0 0 0.5rem 0.5rem;
    box-shadow: 0 2px 8px -2px rgba(0, 0, 0, 0.06);
  }
  .login-card-extended .login-extend-handle {
    bottom: calc(1.25rem + 140px - 1.25rem);
    right: auto;
  }
  .login-extend-icon { transform: rotate(90deg); }
  .login-extend-icon-open { transform: rotate(-90deg); }

  .login-panel {
    width: 100%;
    height: 0;
    border-left: none;
    border-top: 1px solid rgba(0, 0, 0, 0.04);
    border-radius: 0 0 0.5rem 0.5rem;
    transition: height 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
  }
  .login-panel-open {
    height: 140px;
    width: 100%;
  }
  .login-panel-inner {
    width: 100%;
    height: 140px;
    flex-direction: row;
    align-items: flex-start;
    gap: 1.5rem;
  }
}

@media (max-width: 400px) {
  .login-paper { min-height: 400px; }
}

@media (prefers-reduced-motion: reduce) {
  .login-card,
  .login-paper,
  .login-extend-handle,
  .login-panel { transition-duration: 0.01ms; }
  .login-logo { animation: none; }
}
</style>
