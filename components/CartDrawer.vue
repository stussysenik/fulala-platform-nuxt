<script setup lang="ts">
// Cart drawer — premium slide-up cart with smooth checkout flow.
import { ref, watch } from 'vue'
import { useActor } from '~/composables/useActor.ts'
import { useCart } from '~/composables/useCart.ts'
import { useGame } from '~/composables/useGame.ts'
import { useGameBus } from '~/composables/useGameBus.ts'
import { useLocale } from '~/composables/useLocale.ts'
import { useTableSession } from '~/composables/useTableSession.ts'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [] }>()

const cart = useCart()
const game = useGame()
const gameBus = useGameBus()
const actor = useActor()
const locale = useLocale()
const tableSession = useTableSession()
const router = useRouter()

const placing = ref(false)
const done = ref(false)
const orderNumber = ref<string | null>(null)
const orderNote = ref('')
const editingNoteLine = ref<string | null>(null)
const noteDraft = ref('')
const error = ref<string | null>(null)

// Payment states
const paymentStep = ref<'idle' | 'processing' | 'success' | 'error'>('idle')

function startEditNote(lineId: string, current?: string) {
  editingNoteLine.value = lineId
  noteDraft.value = current ?? ''
}

function saveNote(lineId: string) {
  cart.setLineNote(lineId, noteDraft.value)
  editingNoteLine.value = null
  noteDraft.value = ''
}

function cancelEditNote() {
  editingNoteLine.value = null
  noteDraft.value = ''
}

// Close on escape
watch(
  () => props.open,
  val => {
    if (val) {
      done.value = false
      paymentStep.value = 'idle'
      orderNumber.value = null
      error.value = null
    }
  },
)

async function checkout() {
  if (cart.count.value === 0 || placing.value) return
  placing.value = true
  paymentStep.value = 'processing'
  error.value = null

  try {
    const categories = new Set(cart.lines.value.map(l => l.menuItemId))
    const result = await $fetch('/api/order', {
      method: 'POST',
      body: {
        orderType: 'dine_in',
        channel: 'qr',
        tableToken: tableSession.token.value || undefined,
        note: orderNote.value || undefined,
        lines: cart.lines.value.map(l => ({
          menuItemId: l.menuItemId,
          quantity: l.quantity,
          options: l.options,
          note: l.note,
        })),
      },
    })
    await game.awardOrder(cart.lines.value.length, result.total, categories.size)
    gameBus.emit(
      actor.actor.value?.id ?? 'guest-anon',
      actor.role.value ?? 'guest',
      'place_order',
      result.orderId,
      actor.store.value?.id ?? 'store-main',
      {
        xpDelta: Math.floor(result.total / 10),
        message: `Order placed: ${result.orderId.slice(0, 8)}`,
      },
    )
    orderNumber.value = result.orderId.slice(0, 8)
    paymentStep.value = 'success'
    cart.clear()
    done.value = true
    setTimeout(() => {
      done.value = false
      paymentStep.value = 'idle'
      orderNumber.value = null
      orderNote.value = ''
      emit('close')
      // Redirect to live bill so customer can track status + pay
      const token = tableSession.token.value
      router.push(token ? `/bill?token=${token}` : `/bill`)
    }, 2500)
  } catch (e: any) {
    paymentStep.value = 'error'
    error.value = e?.data?.statusMessage || e?.message || 'Order failed — please try again'
    setTimeout(() => {
      paymentStep.value = 'idle'
      error.value = null
    }, 3000)
  } finally {
    placing.value = false
  }
}
</script>

<template>
  <Transition name="overlay">
    <div v-if="open" class="cart-overlay" @click="emit('close')">
      <Transition name="slide-up">
        <div v-if="open" class="cart-panel" @click.stop>
          <!-- Handle bar -->
          <div class="cart-handle">
            <div class="cart-handle-bar" />
          </div>

          <!-- Header -->
          <div class="cart-header">
            <h2 class="cart-title">{{ locale.t("cart.title") }}</h2>
            <button class="cart-close" @click="emit('close')" aria-label="Close">✕</button>
          </div>

          <!-- Success state -->
          <div v-if="done" class="cart-success">
            <div class="cart-success-icon">✓</div>
            <h3 class="cart-success-title">Order placed!</h3>
            <p class="cart-success-sub">Your order is being prepared</p>
            <div class="cart-success-items">{{ cart.count.value }} items · {{ locale.money(cart.subtotal.value) }}</div>
          </div>

          <!-- Cart content -->
          <template v-else>
            <!-- Empty state -->
            <div v-if="cart.count.value === 0" class="cart-empty">
              <div class="cart-empty-icon">🍽️</div>
              <p class="cart-empty-text">{{ locale.t("cart.empty") }}</p>
            </div>

            <template v-else>
              <!-- Processing overlay -->
              <div v-if="paymentStep === 'processing'" class="cart-processing">
                <div class="cart-processing-spinner" />
                <p class="cart-processing-text">Placing your order…</p>
              </div>

              <!-- Error state -->
              <Transition name="fade">
                <div v-if="error" class="cart-error">
                  <span>⚠</span> {{ error }}
                </div>
              </Transition>

              <!-- Line items -->
              <div class="cart-lines">
                <div
                  v-for="line in cart.lines.value"
                  :key="line.id"
                  class="cart-line"
                >
                  <div class="cart-line-main">
                    <span class="cart-line-emoji">{{ line.signatureEmoji ?? "🍽️" }}</span>
                    <div class="cart-line-info">
                      <span class="cart-line-name">{{ line.name }}</span>
                      <div v-if="editingNoteLine === line.id" class="cart-note-edit">
                        <input
                          v-model="noteDraft"
                          class="cart-note-input"
                          placeholder="No onions, extra spicy…"
                          @keyup.enter="saveNote(line.id)"
                          @keyup.esc="cancelEditNote"
                          autofocus
                        />
                        <button class="cart-note-save" @click="saveNote(line.id)">Save</button>
                      </div>
                      <div v-else class="cart-line-bottom">
                        <button
                          v-if="!line.note"
                          class="cart-note-add"
                          @click="startEditNote(line.id)"
                        >
                          + Note
                        </button>
                        <span v-else class="cart-line-note" @click="startEditNote(line.id, line.note)">
                          📝 {{ line.note }}
                        </span>
                      </div>
                    </div>
                    <div class="cart-line-right">
                      <div class="cart-line-qty">
                        <button class="cart-qty-btn" @click="cart.setQuantity(line.id, line.quantity - 1)">−</button>
                        <span class="cart-qty-num">{{ line.quantity }}</span>
                        <button class="cart-qty-btn cart-qty-plus" @click="cart.setQuantity(line.id, line.quantity + 1)">+</button>
                      </div>
                      <span class="cart-line-price">{{ locale.money(line.unitPrice * line.quantity) }}</span>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Order note -->
              <div class="cart-ordernote">
                <textarea
                  v-model="orderNote"
                  class="cart-ordernote-input"
                  rows="2"
                  placeholder="Allergies, birthday, special requests…"
                />
              </div>

              <!-- Total + checkout -->
              <div class="cart-footer">
                <div class="cart-total-row">
                  <span class="cart-total-label">Total</span>
                  <span class="cart-total-amount">{{ locale.money(cart.subtotal.value) }}</span>
                </div>
                <button
                  class="cart-checkout-btn"
                  :class="{ 'is-loading': placing }"
                  :disabled="placing || paymentStep === 'processing'"
                  @click="checkout"
                >
                  <span v-if="!placing">Place order · {{ locale.money(cart.subtotal.value) }}</span>
                  <span v-else class="cart-checkout-loading">
                    <span class="cart-checkout-dot" />
                    <span class="cart-checkout-dot" />
                    <span class="cart-checkout-dot" />
                  </span>
                </button>
                <p class="cart-footer-hint">Pay at counter after dining</p>
              </div>
            </template>
          </template>
        </div>
      </Transition>
    </div>
  </Transition>
</template>

<style scoped>
/* Overlay */
.cart-overlay {
  position: fixed;
  inset: 0;
  z-index: 200;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: flex-end;
  justify-content: center;
}
.overlay-enter-active,
.overlay-leave-active {
  transition: opacity 0.3s ease;
}
.overlay-enter-from,
.overlay-leave-to {
  opacity: 0;
}

/* Panel */
.cart-panel {
  width: 100%;
  max-width: 480px;
  max-height: 85vh;
  background: #fff;
  border-radius: 1.5rem 1.5rem 0 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.slide-up-enter-active {
  transition: transform 0.35s cubic-bezier(0.16, 1, 0.3, 1);
}
.slide-up-leave-active {
  transition: transform 0.25s ease-in;
}
.slide-up-enter-from {
  transform: translateY(100%);
}
.slide-up-leave-to {
  transform: translateY(100%);
}

/* Handle */
.cart-handle {
  display: flex;
  justify-content: center;
  padding: 0.75rem 0 0.25rem;
}
.cart-handle-bar {
  width: 40px;
  height: 4px;
  border-radius: 999px;
  background: var(--color-border);
}

/* Header */
.cart-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.5rem 1.5rem 1rem;
}
.cart-title {
  font-size: 1.35rem;
  font-weight: 800;
  margin: 0;
  color: var(--color-text);
  letter-spacing: -0.01em;
}
.cart-close {
  width: 2rem;
  height: 2rem;
  border-radius: 50%;
  border: none;
  background: transparent;
  color: var(--color-text-muted);
  font-size: 1rem;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.2s ease;
}
.cart-close:hover {
  background: rgba(0, 0, 0, 0.05);
}

/* Success */
.cart-success {
  text-align: center;
  padding: 3rem 1.5rem;
}
.cart-success-icon {
  width: 4rem;
  height: 4rem;
  border-radius: 50%;
  background: var(--color-available);
  color: #fff;
  font-size: 2rem;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 auto 1rem;
  animation: success-pop 0.4s var(--anim-ease-enter);
}
@keyframes success-pop {
  0% { transform: scale(0); }
  60% { transform: scale(1.15); }
  100% { transform: scale(1); }
}
.cart-success-title {
  font-size: 1.35rem;
  font-weight: 800;
  color: var(--color-available);
  margin: 0 0 0.25rem;
}
.cart-success-sub {
  font-size: 0.9rem;
  color: var(--color-text-muted);
  margin: 0 0 0.5rem;
}
.cart-success-items {
  font-size: 0.8rem;
  color: var(--color-text-muted);
  font-weight: 600;
}

/* Empty */
.cart-empty {
  text-align: center;
  padding: 3rem 1.5rem;
}
.cart-empty-icon {
  font-size: 2.5rem;
  margin-bottom: 0.5rem;
}
.cart-empty-text {
  font-size: 0.9rem;
  color: var(--color-text-muted);
  margin: 0;
}

/* Processing */
.cart-processing {
  text-align: center;
  padding: 2rem;
}
.cart-processing-spinner {
  width: 2.5rem;
  height: 2.5rem;
  border: 3px solid var(--color-border);
  border-top-color: var(--color-fulala-red);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
  margin: 0 auto 0.75rem;
}
@keyframes spin { to { transform: rotate(360deg); } }
.cart-processing-text {
  font-size: 0.9rem;
  color: var(--color-text-muted);
  font-weight: 600;
}

/* Error */
.cart-error {
  margin: 0 1rem;
  padding: 0.75rem 1rem;
  background: color-mix(in srgb, var(--color-unavailable) 8%, transparent);
  border: 1px solid color-mix(in srgb, var(--color-unavailable) 30%, transparent);
  border-radius: 0.75rem;
  color: var(--color-unavailable);
  font-size: 0.8rem;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

/* Lines */
.cart-lines {
  flex: 1;
  overflow-y: auto;
  padding: 0 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  -webkit-overflow-scrolling: touch;
}
.cart-line {
  padding: 0.75rem 0;
  border-bottom: 1px solid var(--color-border);
}
.cart-line:last-child {
  border-bottom: none;
}
.cart-line-main {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
}
.cart-line-emoji {
  font-size: 1.5rem;
  flex-shrink: 0;
  margin-top: 0.1rem;
}
.cart-line-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}
.cart-line-name {
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--color-text);
  line-height: 1.3;
}
.cart-line-bottom {
  display: flex;
  align-items: center;
}
.cart-note-add {
  font-size: 0.7rem;
  color: var(--color-text-muted);
  background: none;
  border: none;
  cursor: pointer;
  padding: 0;
  opacity: 0.6;
  transition: opacity 0.2s;
}
.cart-note-add:hover { opacity: 1; }
.cart-line-note {
  font-size: 0.7rem;
  color: var(--color-fulala-red);
  cursor: pointer;
}
.cart-note-edit {
  display: flex;
  gap: 0.35rem;
  margin-top: 0.1rem;
}
.cart-note-input {
  flex: 1;
  font-size: 0.75rem;
  padding: 0.35rem 0.6rem;
  border: 1px solid var(--color-border);
  border-radius: 0.5rem;
  background: var(--color-bg);
  color: var(--color-text);
  outline: none;
}
.cart-note-input:focus {
  border-color: var(--color-fulala-red);
}
.cart-note-save {
  font-size: 0.7rem;
  font-weight: 700;
  padding: 0.35rem 0.75rem;
  border: none;
  border-radius: 0.5rem;
  background: var(--color-fulala-red);
  color: #fff;
  cursor: pointer;
}
.cart-line-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.35rem;
  flex-shrink: 0;
}
.cart-line-qty {
  display: flex;
  align-items: center;
  gap: 0.15rem;
}
.cart-qty-btn {
  width: 1.75rem;
  height: 1.75rem;
  border-radius: 50%;
  border: none;
  background: var(--color-border);
  color: var(--color-text);
  font-size: 1rem;
  font-weight: 700;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: transform 0.15s ease;
}
.cart-qty-btn:active {
  transform: scale(0.9);
}
.cart-qty-plus {
  background: var(--color-fulala-red);
  color: #fff;
}
.cart-qty-num {
  font-size: 0.85rem;
  font-weight: 700;
  min-width: 1.5rem;
  text-align: center;
  font-variant-numeric: tabular-nums;
}
.cart-line-price {
  font-size: 0.85rem;
  font-weight: 700;
  color: var(--color-text);
  font-variant-numeric: tabular-nums;
}

/* Order note */
.cart-ordernote {
  padding: 0.75rem 1.5rem 0;
}
.cart-ordernote-input {
  width: 100%;
  font-size: 0.8rem;
  padding: 0.6rem 0.75rem;
  border: 1px solid var(--color-border);
  border-radius: 0.75rem;
  background: var(--color-bg);
  color: var(--color-text);
  resize: none;
  outline: none;
  font-family: inherit;
}
.cart-ordernote-input:focus {
  border-color: var(--color-fulala-red);
}
.cart-ordernote-input::placeholder {
  color: var(--color-text-muted);
  opacity: 0.6;
}

/* Footer */
.cart-footer {
  padding: 1rem 1.5rem 1.5rem;
  border-top: 1px solid var(--color-border);
}
.cart-total-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: 0.75rem;
}
.cart-total-label {
  font-size: 0.85rem;
  color: var(--color-text-muted);
  font-weight: 500;
}
.cart-total-amount {
  font-size: 1.35rem;
  font-weight: 800;
  color: var(--color-text);
  font-variant-numeric: tabular-nums;
}
.cart-checkout-btn {
  width: 100%;
  padding: 1rem;
  border: none;
  border-radius: 1rem;
  background: var(--color-fulala-red);
  color: #fff;
  font-size: 1rem;
  font-weight: 700;
  cursor: pointer;
  transition: transform 0.15s ease, box-shadow 0.2s ease, opacity 0.2s ease;
  box-shadow: 0 4px 15px color-mix(in srgb, var(--color-fulala-red) 25%, transparent);
}
.cart-checkout-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 6px 20px color-mix(in srgb, var(--color-fulala-red) 35%, transparent);
}
.cart-checkout-btn:active:not(:disabled) {
  transform: scale(0.98);
}
.cart-checkout-btn:disabled {
  opacity: 0.7;
  cursor: default;
}
.cart-checkout-loading {
  display: flex;
  justify-content: center;
  gap: 0.35rem;
}
.cart-checkout-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #fff;
  animation: dot-pulse 1.4s infinite;
}
.cart-checkout-dot:nth-child(2) { animation-delay: 0.2s; }
.cart-checkout-dot:nth-child(3) { animation-delay: 0.4s; }
@keyframes dot-pulse {
  0%, 80%, 100% { opacity: 0.3; transform: scale(0.8); }
  40% { opacity: 1; transform: scale(1); }
}
.cart-footer-hint {
  text-align: center;
  font-size: 0.7rem;
  color: var(--color-text-muted);
  margin: 0.5rem 0 0;
  opacity: 0.7;
}

/* Transitions */
.fade-enter-active, .fade-leave-active {
  transition: opacity 0.3s ease;
}
.fade-enter-from, .fade-leave-to {
  opacity: 0;
}

@media (min-width: 768px) {
  .cart-overlay {
    align-items: center;
  }
  .cart-panel {
    border-radius: 1.5rem;
    max-height: 90vh;
  }
  .cart-handle {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .cart-success-icon { animation: none; }
  .cart-processing-spinner { animation: none; }
}
</style>
