<script setup lang="ts">
// Cart drawer — review lines, adjust qty, place order.
import { ref } from "vue";
import { useCart } from "~/composables/useCart.ts";
import { useGame } from "~/composables/useGame.ts";
import { useLocale } from "~/composables/useLocale.ts";
import { useTableSession } from "~/composables/useTableSession.ts";

defineProps<{ open: boolean }>();
const emit = defineEmits<{ close: [] }>();

const cart = useCart();
const game = useGame();
const locale = useLocale();
const tableSession = useTableSession();
const router = useRouter();

const placing = ref(false);
const done = ref(false);

async function checkout() {
  if (cart.count.value === 0) return;
  placing.value = true;
  try {
    const categories = new Set(cart.lines.value.map((l) => l.menuItemId));
    const result = await $fetch("/api/order", {
      method: "POST",
      body: {
        orderType: "dine_in",
        tableToken: tableSession.token.value || undefined,
        lines: cart.lines.value.map((l) => ({ menuItemId: l.menuItemId, quantity: l.quantity, options: l.options })),
      },
    });
    // Always award XP (guest mode for now)
    await game.awardOrder(cart.lines.value.length, result.total, categories.size);
    cart.clear();
    done.value = true;
    // Send the guest to the live tracker (Milestone D) once the kitchen has it.
    setTimeout(() => {
      done.value = false;
      emit("close");
      router.push(`/order/${result.orderId}`);
    }, 1200);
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
          <div class="flex flex-col gap-3">
            <div v-for="line in cart.lines.value" :key="line.id" class="flex items-center gap-3 p-3 rounded-xl" style="background: color-mix(in srgb, var(--color-accent) 6%, transparent);">
              <span class="text-xl">{{ line.signatureEmoji ?? "🍽️" }}</span>
              <div class="flex-1 min-w-0">
                <div class="text-sm font-semibold truncate" style="color: var(--color-text);">{{ line.name }}</div>
                <div class="text-xs" style="color: var(--color-text-muted);">{{ locale.money(line.unitPrice) }}</div>
              </div>
              <div class="flex items-center gap-2">
                <button class="w-7 h-7 rounded-full border-none cursor-pointer flex items-center justify-center" style="background: var(--color-border); color: var(--color-text);" @click="cart.setQuantity(line.id, line.quantity - 1)">−</button>
                <span class="text-sm font-mono w-4 text-center" style="color: var(--color-text);">{{ line.quantity }}</span>
                <button class="w-7 h-7 rounded-full border-none cursor-pointer flex items-center justify-center" style="background: var(--color-accent); color: #000;" @click="cart.setQuantity(line.id, line.quantity + 1)">+</button>
              </div>
            </div>
          </div>

          <div class="mt-4 pt-4 border-t" style="border-color: var(--color-border);">
            <div class="flex justify-between text-sm mb-1" style="color: var(--color-text-muted);">
              <span>{{ locale.t("cart.total") }}</span>
              <span class="font-mono" style="color: var(--color-text);">{{ locale.money(cart.subtotal.value) }}</span>
            </div>
            <button
              class="w-full mt-3 py-3 rounded-xl border-none cursor-pointer font-semibold text-base disabled:opacity-50"
              style="background: var(--color-accent); color: #000;"
              :disabled="placing"
              @click="checkout"
            >
              {{ placing ? "…" : locale.t("cart.checkout") }}
            </button>
          </div>
        </template>
      </template>
    </div>
  </div>
</template>
