<script setup lang="ts">
// ============================================================================
// Admin NFC Card Provisioning — register new member cards.
// ============================================================================
// Staff tap a blank NFC card → enter member details → card is now linked.
// The card UID is the "distilled binary" — all identity resolves from it.

import { useActor } from '~/composables/useActor.ts'
import { useAuth } from '~/composables/useAuth.ts'

definePageMeta({ layout: 'admin' })

const auth = useAuth()
const actor = useActor()
const router = useRouter()

onMounted(async () => {
  await auth.fetchMe()
  if (!auth.isAuthenticated.value) router.push('/admin/login')
})

type ProvisionState = 'waiting' | 'read' | 'registering' | 'done' | 'error'
const state = ref<ProvisionState>('waiting')
const cardUid = ref('')
const form = ref({ name: '', email: '', phone: '', avatarEmoji: '🥟' })
const registeredMember = ref<any>(null)
const registeredMembers = ref<any[]>([])

const _avatars = ['🥟', '🍜', '🐉', '🌸', '🎋', '🏮', '🎍', '🐼']

// Simulate NFC read (in production: Web NFC API or serial reader)
function _simulateRead() {
  state.value = 'waiting'
  setTimeout(() => {
    cardUid.value = `NFC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`
    state.value = 'read'
  }, 1500)
}

async function _registerCard() {
  if (!cardUid.value || !form.value.name.trim()) return
  state.value = 'registering'

  try {
    const res = await $fetch('/api/members/register', {
      method: 'POST',
      body: {
        cardUid: cardUid.value,
        ...form.value,
        storeId: actor.store.value?.id ?? 'store-main',
      },
    })
    registeredMember.value = (res as any).member
  } catch {
    // Demo fallback
    registeredMember.value = {
      id: `mbr-${Date.now()}`,
      cardUid: cardUid.value,
      ...form.value,
      points: 0,
      tier: 'dough',
      visits: 0,
      streak: 0,
      createdAt: Date.now(),
    }
  }

  registeredMembers.value.unshift(registeredMember.value)
  state.value = 'done'
}

function _reset() {
  state.value = 'waiting'
  cardUid.value = ''
  form.value = { name: '', email: '', phone: '', avatarEmoji: '🥟' }
  registeredMember.value = null
}

function _removeMember(id: string) {
  registeredMembers.value = registeredMembers.value.filter(m => m.id !== id)
}
</script>

<template>
  <div class="provision-page">
    <header class="provision-header">
      <h2 class="provision-title">NFC Cards</h2>
      <p class="provision-subtitle">Tap a blank card to register a new member. The card becomes their identity — tap to order, earn points, level up.</p>
    </header>

    <!-- Reader -->
    <div class="provision-reader" :class="`provision-reader--${state}`">
      <div v-if="state === 'waiting'" class="provision-waiting">
        <div class="provision-nfc-icon">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <path d="M6 8.5a6 6 0 0 1 12 0M8 11a3 3 0 0 1 6 0M10 13.5v2" stroke-linecap="round" />
          </svg>
        </div>
        <p class="provision-waiting-text">Tap a blank NFC card on the reader</p>
        <button class="provision-sim-btn" @click="simulateRead">Simulate tap</button>
      </div>

      <div v-else-if="state === 'read'" class="provision-read">
        <div class="provision-card-preview">🥟</div>
        <p class="provision-read-text">Card detected</p>
        <code class="provision-card-uid">{{ cardUid }}</code>
      </div>

      <div v-else-if="state === 'registering'" class="provision-registering">
        <div class="provision-spinner" />
        <p>Registering…</p>
      </div>

      <div v-else-if="state === 'done'" class="provision-done">
        <span class="provision-done-icon">✓</span>
        <p class="provision-done-text">Card registered!</p>
        <p class="provision-done-name">{{ registeredMember?.name }} · {{ registeredMember?.tier }}</p>
      </div>
    </div>

    <!-- Registration form -->
    <Transition name="slide">
      <div v-if="state === 'read'" class="provision-form">
        <h3 class="provision-form-title">Member details</h3>
        <div class="provision-form-fields">
          <label class="provision-field">
            <span class="provision-field-label">Name</span>
            <input v-model="form.name" placeholder="Tereza Nováková" class="provision-input" />
          </label>
          <label class="provision-field">
            <span class="provision-field-label">Email (optional)</span>
            <input v-model="form.email" type="email" placeholder="tereza@email.com" class="provision-input" />
          </label>
          <label class="provision-field">
            <span class="provision-field-label">Phone (optional)</span>
            <input v-model="form.phone" placeholder="+420 777 123 456" class="provision-input" />
          </label>
          <div class="provision-field">
            <span class="provision-field-label">Avatar</span>
            <div class="provision-avatars">
              <button
                v-for="a in avatars"
                :key="a"
                class="provision-avatar"
                :class="{ active: form.avatarEmoji === a }"
                @click="form.avatarEmoji = a"
              >
                {{ a }}
              </button>
            </div>
          </div>
        </div>
        <button class="provision-submit" :disabled="!form.name.trim()" @click="registerCard">Register member</button>
      </div>
    </Transition>

    <!-- Recently registered -->
    <div v-if="registeredMembers.length > 0" class="provision-recent">
      <h3 class="provision-recent-title">Recently registered</h3>
      <div class="provision-recent-list">
        <div v-for="m in registeredMembers" :key="m.id" class="provision-recent-item">
          <span class="provision-recent-avatar">{{ m.avatarEmoji || "🥟" }}</span>
          <div class="provision-recent-info">
            <span class="provision-recent-name">{{ m.name }}</span>
            <span class="provision-recent-uid">{{ m.cardUid }}</span>
          </div>
          <button class="provision-recent-remove" @click="removeMember(m.id)" title="Remove">✕</button>
        </div>
      </div>
      <button v-if="state === 'done'" class="provision-next" @click="reset">Register another card</button>
    </div>
  </div>
</template>

<style scoped>
.provision-page { padding: 1.5rem; max-width: 500px; }
.provision-header { margin-bottom: 1.5rem; }
.provision-title { font-size: 1.15rem; font-weight: 700; color: #2C2C2C; margin: 0; }
.provision-subtitle { font-size: 0.78rem; color: #6B6B6B; margin: 0.15rem 0 0; }

/* Reader */
.provision-reader {
  background: #fff;
  border: 2px dashed #E8E8E4;
  border-radius: 1rem;
  padding: 2rem;
  text-align: center;
  min-height: 180px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s ease;
}
.provision-reader--read { border-color: #2563eb; background: rgba(37, 99, 235, 0.02); }
.provision-reader--done { border-color: #16a34a; background: rgba(22, 163, 74, 0.02); }
.provision-waiting { display: flex; flex-direction: column; align-items: center; gap: 0.75rem; }
.provision-nfc-icon { color: #9ca3af; }
.provision-waiting-text { font-size: 0.85rem; color: #525252; margin: 0; }
.provision-sim-btn { padding: 0.4rem 1rem; background: none; border: 1px solid #E8E8E4; border-radius: 0.4rem; font-size: 0.72rem; color: #6B6B6B; cursor: pointer; min-height: var(--touch-min); }
.provision-sim-btn:hover { border-color: #d0d0cc; }

.provision-read { display: flex; flex-direction: column; align-items: center; gap: 0.5rem; }
.provision-card-preview { font-size: 2.5rem; }
.provision-read-text { font-size: 0.85rem; font-weight: 600; color: #2563eb; margin: 0; }
.provision-card-uid { font-size: 0.72rem; color: #9ca3af; font-family: monospace; }

.provision-registering { display: flex; flex-direction: column; align-items: center; gap: 0.5rem; font-size: 0.8rem; color: #6B6B6B; }
.provision-spinner { width: 1.5rem; height: 1.5rem; border: 2px solid #E8E8E4; border-top-color: var(--color-fulala-red); border-radius: 50%; animation: prov-spin 0.6s linear infinite; }
@keyframes prov-spin { to { transform: rotate(360deg); } }

.provision-done { display: flex; flex-direction: column; align-items: center; gap: 0.25rem; }
.provision-done-icon { width: 2.5rem; height: 2.5rem; border-radius: 50%; background: rgba(22, 163, 74, 0.1); color: #16a34a; display: flex; align-items: center; justify-content: center; font-size: 1.25rem; }
.provision-done-text { font-size: 0.85rem; font-weight: 600; color: #16a34a; margin: 0; }
.provision-done-name { font-size: 0.72rem; color: #6B6B6B; margin: 0; }

/* Form */
.provision-form { margin-top: 1.25rem; }
.provision-form-title { font-size: 0.9rem; font-weight: 600; color: #2C2C2C; margin: 0 0 0.75rem; }
.provision-form-fields { display: flex; flex-direction: column; gap: 0.6rem; margin-bottom: 1rem; }
.provision-field { display: flex; flex-direction: column; gap: 0.2rem; }
.provision-field-label { font-size: 0.68rem; font-weight: 600; color: #6B6B6B; text-transform: uppercase; letter-spacing: 0.04em; }
.provision-input { padding: 0.5rem 0.65rem; border: 1px solid #E8E8E4; border-radius: 0.4rem; font-size: 0.8rem; color: #2C2C2C; outline: none; }
.provision-input:focus { border-color: #2563eb; }
.provision-avatars { display: flex; gap: 0.35rem; flex-wrap: wrap; }
.provision-avatar { width: 2.25rem; height: 2.25rem; border-radius: 50%; border: 2px solid #E8E8E4; background: #fff; font-size: 1.1rem; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: all 0.12s ease; }
.provision-avatar.active { border-color: var(--color-fulala-red); background: rgba(232, 54, 54, 0.04); }
.provision-submit { width: 100%; padding: 0.65rem; background: var(--color-fulala-red); color: #fff; border: none; border-radius: 0.5rem; font-size: 0.85rem; font-weight: 600; cursor: pointer; min-height: var(--touch-comfortable); }
.provision-submit:disabled { opacity: 0.4; cursor: not-allowed; }

/* Recent */
.provision-recent { margin-top: 1.5rem; }
.provision-recent-title { font-size: 0.78rem; font-weight: 700; color: #9ca3af; text-transform: uppercase; letter-spacing: 0.05em; margin: 0 0 0.5rem; }
.provision-recent-list { display: flex; flex-direction: column; gap: 0.35rem; }
.provision-recent-item { display: flex; align-items: center; gap: 0.6rem; padding: 0.5rem 0.65rem; background: #fff; border: 1px solid #E8E8E4; border-radius: 0.5rem; }
.provision-recent-avatar { font-size: 1.1rem; }
.provision-recent-info { flex: 1; display: flex; flex-direction: column; gap: 0.05rem; min-width: 0; }
.provision-recent-name { font-size: 0.78rem; font-weight: 500; color: #2C2C2C; }
.provision-recent-uid { font-size: 0.6rem; color: #9ca3af; font-family: monospace; }
.provision-recent-remove { width: 1.5rem; height: 1.5rem; border: none; background: none; color: #ccc; cursor: pointer; border-radius: 50%; display: flex; align-items: center; justify-content: center; }
.provision-recent-remove:hover { color: #dc2626; background: rgba(220, 38, 38, 0.05); }
.provision-next { width: 100%; margin-top: 0.75rem; padding: 0.5rem; background: none; border: 1px solid #E8E8E4; border-radius: 0.5rem; font-size: 0.78rem; color: #525252; cursor: pointer; min-height: var(--touch-min); }

.slide-enter-active { transition: all 0.25s cubic-bezier(0.34, 1.56, 0.64, 1); }
.slide-enter-from { opacity: 0; transform: translateY(-8px); }
</style>
