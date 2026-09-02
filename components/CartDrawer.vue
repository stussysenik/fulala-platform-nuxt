<script setup lang="ts">
// Cart drawer — review lines, add notes/modifiers, place order, mock pay.
import { ref } from "vue";
import { useCart } from "~/composables/useCart.ts";
import { useGame } from "~/composables/useGame.ts";
import { useGameBus } from "~/composables/useGameBus.ts";
import { useLocale } from "~/composables/useLocale.ts";
import { useTableSession } from "~/composables/useTableSession.ts";
import { useActor } from "~/composables/useActor.ts";

defineProps<{ open: boolean }>();
const emit = defineEmits<{ close: [] }>();

const cart = useCart();
const game = useGame();
const gameBus = useGameBus();
const actor = useActor();
const locale = useLocale();
const tableSession = useTableSession();
const router = useRouter();

const placing = ref(false);
const done = ref(false);
const orderNumber = ref<string | null>(null);
const orderNote = ref("");
const editingNoteLine = ref<string | null>(null);
const noteDraft = ref("");

// Mock payment states (visual only — no Stripe keys needed)
const paymentStep = ref<"idle" | "processing" | "success">("idle");

function startEditNote(lineId: string, current?: string) {
  editingNoteLine.value = lineId;
  noteDraft.value = current ?? "";
}

function saveNote(lineId: string) {
  cart.setLineNote(lineId, noteDraft.value);
  editingNoteLine.value = null;
  noteDraft.value = "";
}

function cancelEditNote() {
  editingNoteLine.value = null;
  noteDraft.value = "";
}

async function checkout() {
  if (cart.count.value === 0 || placing.value) return;
  placing.value = true;
  paymentStep.value = "processing";

  // Simulate payment processing (visual only — replace with real Stripe later)
  await new Promise((r) => setTimeout(r, 1500));

  try {
    const categories = new Set(cart.lines.value.map((l) => l.menuItemId));
    const result = await $fetch("/api/order", {
      method: "POST",
      body: {
        orderType: "dine_in",
        channel: "qr",
        tableToken: tableSession.token.value || undefined,
        note: orderNote.value || undefined,
        lines: cart.lines.value.map((l) => ({
          menuItemId: l.menuItemId, quantity: l.quantity, options: l.options, note: l.note,
        })),
      },
    });
    await game.awardOrder(cart.lines.value.length, result.total, categories.size);
    // Emit to game bus: actor interaction → XP + potential achievements
    gameBus.emit(
      actor.actor.value?.id ?? "guest-anon",
      actor.role.value ?? "guest",
      "place_order",
      result.orderId,
      actor.store.value?.id ?? "store-main",
      { xpDelta: Math.floor(result.total / 10), message: `Order placed: ${result.orderId.slice(0, 8)}` },
    );
    orderNumber.value = result.orderId.slice(0, 8);
    paymentStep.value = "success";
    cart.clear();
    done.value = true;
    setTimeout(() => {
      done.value = false;
      paymentStep.value = "idle";
      orderNumber.value = null;
      orderNote.value = "";
      emit("close");
      router.push(`/order/${result.orderId}`);
    }, 2000);
  } catch (e: any) {
    paymentStep.value = "idle";
    alert(e?.data?.statusMessage || e?.message || "Order failed — please try again");
  } finally {
    placing.value = false;
  }
}
</script>

<template>
  <div v-if="open" class="fixed inset-0 z-50 flex items-end justify-center" style="background: rgba(0,0,0,0.5);" @click="emit('close')">
    <div
      class="w-full max-w-lg rounded-t-2xl p-6 max-h-[80vh] overflow-y-auto"
      style="background: var(--color-surface); border: 1px solid var(--color-border); border-bottom: none;"
      @click.stop
    >
      <div class="flex items-center justify-between mb-4">
        <h2 class="font-serif text-2xl font-bold m-0" style="color: var(--color-text);">{{ locale.t("cart.title") }}</h2>
        <button class="border-none bg-transparent text-xl cursor-pointer" style="color: var(--color-text-muted);" @click="emit('close')">✕</button>
      </div>

      <div v-if="done" class="text-center py-8 animate-pop">
        <div class="text-5xl mb-3">🎉</div>
        <div class="font-serif text-xl font-bold" style="color: var(--color-available);">Order placed!</div>
        <p class="text-sm mt-1" style="color: var(--color-text-muted);">+{{ 10 + Math.min(cart.count.value, 5) * 2 }} XP earned</p>
      </div>

      <template v-else>
        <p v-if="cart.count.value === 0" class="text-sm" style="color: var(--color-text-muted);">{{ locale.t("cart.empty") }}</p>

        <template v-else>
          <p v-if="cart.count.value === 0" class="text-sm" style="color: var(--color-text-muted);">{{ locale.t("cart.empty") }}</p>

          <template v-else>
          <!-- Payment processing overlay -->
          <div v-if="paymentStep !== 'idle'" class="text-center py-6">
            <div v-if="paymentStep === 'processing'">
              <div class="payment-spinner mx-auto mb-3" />
              <div class="text-sm font-semibold" style="color: var(--color-text);">Processing payment…</div>
              <div class="text-xs mt-1" style="color: var(--color-text-muted);">{{ locale.money(cart.subtotal.value) }} via card</div>
            </div>
            <div v-else-if="paymentStep === 'success'" class="animate-pop">
              <div class="text-4xl mb-2">✓</div>
              <div class="text-sm font-semibold" style="color: var(--color-available);">Payment confirmed</div>
            </div>
          </div>

          <template v-else>
          <!-- Line items with note editing -->
          <div class="flex flex-col gap-3">
            <div v-for="line in cart.lines.value" :key="line.id" class="p-3 rounded-xl" style="background: color-mix(in srgb, var(--color-accent) 6%, transparent);">
              <div class="flex items-center gap-3">
                <span class="text-xl">{{ line.signatureEmoji ?? "🍽️" }}</span>
                <div class="flex-1 min-w-0">
                  <div class="text-sm font-semibold truncate" style="color: var(--color-text);">{{ line.name }}</div>
                  <div class="text-xs" style="color: var(--color-text-muted);">{{ locale.money(line.unitPrice) }} × {{ line.quantity }}</div>
                </div>
                <div class="flex items-center gap-2">
                  <button class="w-7 h-7 rounded-full border-none cursor-pointer flex items-center justify-center" style="background: var(--color-border); color: var(--color-text);" @click="cart.setQuantity(line.id, line.quantity - 1)">−</button>
                  <span class="text-sm font-mono w-4 text-center" style="color: var(--color-text);">{{ line.quantity }}</span>
                  <button class="w-7 h-7 rounded-full border-none cursor-pointer flex items-center justify-center" style="background: var(--color-accent); color: #000;" @click="cart.setQuantity(line.id, line.quantity + 1)">+</button>
                </div>
              </div>
              <!-- Line note: modifier like "no onions" -->
              <div v-if="editingNoteLine === line.id" class="mt-2 flex gap-2">
                <input
                  v-model="noteDraft"
                  class="flex-1 text-xs px-2 py-1 rounded-lg border"
                  style="border-color: var(--color-border); background: var(--color-surface); color: var(--color-text);"
                  placeholder="No onions, extra spicy…"
                  @keyup.enter="saveNote(line.id)"
                  @keyup.esc="cancelEditNote"
                />
                <button class="text-xs px-2 py-1 rounded-lg border-none cursor-pointer" style="background: var(--color-accent);" @click="saveNote(line.id)">Save</button>
                <button class="text-xs px-2 py-1 rounded-lg border-none cursor-pointer" style="background: var(--color-border);" @click="cancelEditNote">✕</button>
              </div>
              <div v-else class="mt-1 flex items-center gap-2">
                <button
                  v-if="!line.note"
                  class="text-xs opacity-50 hover:opacity-100 border-none bg-transparent cursor-pointer p-0"
                  style="color: var(--color-text-muted);"
                  @click="startEditNote(line.id)"
                >+ Note</button>
                <div v-else class="text-xs" style="color: var(--color-fulala-red);">
                  📝 {{ line.note }}
                  <button class="ml-1 border-none bg-transparent cursor-pointer opacity-50 hover:opacity-100" style="color: inherit;" @click="startEditNote(line.id, line.note)">edit</button>
                </div>
              </div>
            </div>
          </div>

          <!-- Order-level note -->
          <div class="mt-3">
            <textarea
              v-model="orderNote"
              class="w-full text-xs px-3 py-2 rounded-lg border resize-none"
              style="border-color: var(--color-border); background: var(--color-surface); color: var(--color-text);"
              rows="2"
              placeholder="Allergies, birthday, special requests…"
            />
          </div>

          <!-- Total + checkout -->
          <div class="mt-4 pt-4 border-t" style="border-color: var(--color-border);">
            <div class="flex justify-between text-sm mb-1" style="color: var(--color-text-muted);">
              <span>{{ locale.t("cart.total") }}</span>
              <span class="font-mono font-bold" style="color: var(--color-text);">{{ locale.money(cart.subtotal.value) }}</span>
            </div>
            <div class="text-xs mb-3" style="color: var(--color-text-muted);">
              Pay at counter after dining
            </div>
            <button
              class="w-full mt-1 py-3 rounded-xl border-none cursor-pointer font-semibold text-base disabled:opacity-50"
              style="background: var(--color-accent); color: #000;"
              :disabled="placing"
              @click="checkout"
            >
              {{ placing ? "…" : "Place order · " + locale.money(cart.subtotal.value) }}
            </button>
          </div>
          </template>
          </template>
        </template>
      </template>
    </div>
  </div>
</template>

<style scoped>
.payment-spinner {
  width: 2rem;
  height: 2rem;
  border: 3px solid var(--color-border);
  border-top-color: var(--color-accent);
  border-radius: 50%;
  animation: payment-spin 0.8s linear infinite;
}
@keyframes payment-spin { to { transform: rotate(360deg); } }
.animate-pop { animation: pop 0.3s ease; }
@keyframes pop { from { transform: scale(0.8); opacity: 0; } to { transform: scale(1); opacity: 1; } }
</style>
