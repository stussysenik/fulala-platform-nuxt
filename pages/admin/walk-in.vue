<script setup lang="ts">
// ============================================================================
// Walk-in — staff counter POS. Three intake modes (faithful port of the
// reference /admin/order-entry, extended to the restaurant's three modes):
//   • Dine in   — eat-in at a table (requires a table → table session)
//   • Take away — pick-up at the counter
//   • Pre-order — pre-make, pre-pay, food ready (customer name + ready time)
// Orders are tagged source "waiter" via POST /api/order and land on the board.
// ============================================================================
import { useAuth } from "~/composables/useAuth.ts";
import { useLocale } from "~/composables/useLocale.ts";
import { useCart } from "~/composables/useCart.ts";
import type { Category, MenuItem, OrderLineOption } from "~/utils/types.ts";
import LayoutRenderer from "~/components/admin/LayoutRenderer.vue";
import ModifierSelector from "~/components/admin/ModifierSelector.vue";

definePageMeta({ layout: "admin" });

const auth = useAuth();
const locale = useLocale();
const cart = useCart();
const router = useRouter();

onMounted(async () => {
  await auth.fetchMe();
  if (!auth.isAuthenticated.value) router.push("/admin/login");
});

type Mode = "dine_in" | "takeaway" | "preorder";
const mode = ref<Mode>("dine_in");

const MODES: { key: Mode; labelKey: "admin.aoEntryModeEatIn" | "admin.aoEntryModeTakeaway" | "admin.aoEntryModePreorder" }[] = [
  { key: "dine_in", labelKey: "admin.aoEntryModeEatIn" },
  { key: "takeaway", labelKey: "admin.aoEntryModeTakeaway" },
  { key: "preorder", labelKey: "admin.aoEntryModePreorder" },
];

// --- tables --------------------------------------------------------------
interface TableRow { id: string; label: string; seats: number; status: string; isActive: boolean }
const tables = ref<TableRow[]>([]);
const tableId = ref("");
const tableLabel = ref("");
const tableToken = ref("");

async function loadTables() {
  tables.value = await $fetch<TableRow[]>("/api/admin/tables");
}

async function onTablePick(id: string) {
  tableId.value = id;
  const t = tables.value.find((x) => x.id === id);
  tableLabel.value = t?.label ?? "";
  // Open (or reuse) a table session so orders bind to this table.
  const res = await $fetch<{ token: string }>(`/api/admin/tables/${id}/session`, { method: "POST" });
  tableToken.value = res.token;
}

onMounted(loadTables);

// --- menu + selection ----------------------------------------------------
const { data: menu } = await useFetch<{ category: Category; items: MenuItem[] }[]>("/api/menu");

const selectedItem = ref<MenuItem | null>(null);
const showModifiers = ref(false);

function handleSelect(item: MenuItem) {
  if ((item.optionGroups ?? []).length > 0) {
    selectedItem.value = item;
    showModifiers.value = true;
  } else {
    cart.add({ id: item.id, name: item.name, price: item.price, signatureEmoji: item.signatureEmoji });
  }
}

function handleAddToOrder(payload: { item: MenuItem; quantity: number; options: OrderLineOption[] }) {
  for (let i = 0; i < payload.quantity; i++) {
    cart.add(
      { id: payload.item.id, name: payload.item.name, price: payload.item.price, signatureEmoji: payload.item.signatureEmoji },
      payload.options,
    );
  }
  showModifiers.value = false;
  selectedItem.value = null;
}

// --- customer (pre-order) ------------------------------------------------
const customerName = ref("");
const fulfilAt = ref("");

// --- validation ----------------------------------------------------------
const needsTable = computed(() => mode.value === "dine_in");
const needsCustomer = computed(() => mode.value === "preorder");
const canOrder = computed(() => {
  if (cart.count.value === 0) return false;
  if (needsTable.value && !tableId.value) return false;
  if (needsCustomer.value && !customerName.value.trim()) return false;
  return true;
});

// --- checkout ------------------------------------------------------------
const submitting = ref(false);
const justPlaced = ref("");

async function checkout() {
  if (!canOrder.value) return;
  submitting.value = true;
  try {
    const fulfilment = mode.value === "takeaway" ? "takeaway" : "eat_in";
    const orderType = mode.value === "preorder" ? "preorder" : "dine_in";
    await $fetch("/api/order", {
      method: "POST",
      body: {
        orderType,
        fulfilment: mode.value === "preorder" ? undefined : fulfilment,
        tableToken: needsTable.value ? tableToken.value : undefined,
        customerName: needsCustomer.value ? customerName.value.trim() : undefined,
        lines: cart.lines.value.map((l) => ({ menuItemId: l.menuItemId, quantity: l.quantity, options: l.options })),
      },
    });
    const placedFor = needsTable.value ? `${locale.t("admin.aoTable")} ${tableLabel.value}` : locale.t("admin.aoEntryOrderWord");
    justPlaced.value = `${locale.t("admin.aoEntrySent")} ${placedFor}`;
    cart.clear();
    tableId.value = "";
    tableLabel.value = "";
    tableToken.value = "";
    customerName.value = "";
    fulfilAt.value = "";
  } catch (e) {
    alert(locale.t("admin.aoEntryError"));
  } finally {
    submitting.value = false;
  }
}

const modeLocked = computed(() => cart.count.value > 0);
</script>

<template>
  <div class="walk-in p-6">
    <!-- Header -->
    <header class="wi-head">
      <div>
        <h1 class="text-2xl font-bold m-0" style="color: #2C2C2C;">{{ locale.t("admin.aoEntryTitle") }}</h1>
        <p class="text-sm mt-1 max-w-xl" style="color: #6B6B6B;">{{ locale.t("admin.aoEntrySubtitle") }}</p>
      </div>
      <div class="wi-controls">
        <!-- Mode selector -->
        <div class="wi-mode seg" role="group" :aria-label="locale.t('admin.aoEntrySelectMode')">
          <button
            v-for="m in MODES"
            :key="m.key"
            class="seg-btn"
            :class="{ on: mode === m.key }"
            :disabled="modeLocked"
            @click="mode = m.key"
          >{{ locale.t(m.labelKey) }}</button>
        </div>
        <!-- Cart button -->
        <button class="wi-cart" :disabled="cart.count.value === 0" @click="null">
          🛒 {{ cart.count.value }}
          <span v-if="cart.count.value > 0">· {{ locale.money(cart.subtotal.value) }}</span>
        </button>
      </div>
    </header>

    <!-- Mode-specific fields -->
    <div class="wi-fields">
      <label v-if="needsTable" class="field">
        <span>{{ locale.t("admin.aoTable") }}</span>
        <select :value="tableId" @change="onTablePick(($event.target as HTMLSelectElement).value)">
          <option value="" disabled>{{ locale.t("admin.aoEntryChoose") }}</option>
          <option v-for="t in tables" :key="t.id" :value="t.id">{{ t.label }} · {{ t.seats }}p</option>
        </select>
      </label>
      <template v-if="needsCustomer">
        <label class="field">
          <span>{{ locale.t("admin.aoEntryCustomerName") }}</span>
          <input v-model="customerName" type="text" placeholder="…" />
        </label>
        <label class="field">
          <span>{{ locale.t("admin.aoEntryFulfilAt") }}</span>
          <input v-model="fulfilAt" type="datetime-local" />
        </label>
      </template>
    </div>

    <!-- Status messages -->
    <p v-if="justPlaced" class="wi-placed" role="status">{{ justPlaced }}</p>
    <p v-if="!canOrder && cart.count.value === 0" class="wi-hint">{{ locale.t("admin.aoEntryHint") }}</p>
    <p v-else-if="needsTable && !tableId" class="wi-hint">{{ locale.t("admin.aoEntryNeedsTable") }}</p>
    <p v-else-if="needsCustomer && !customerName.trim()" class="wi-hint">{{ locale.t("admin.aoEntryNeedsName") }}</p>

    <!-- Menu (tap-to-add) -->
    <main class="wi-menu" :class="{ locked: needsTable && !tableId }">
      <LayoutRenderer page-type="order" :interactive="true" @select="handleSelect" />
      <p v-if="!menu || menu.length === 0" class="wi-empty">No menu items.</p>
    </main>

    <!-- Cart drawer (inline panel) -->
    <aside v-if="cart.count.value > 0" class="wi-cart-panel">
      <div class="cart-head">
        <h2 class="text-lg font-bold m-0" style="color: #2C2C2C;">{{ locale.t("admin.aoEntryCart") }}</h2>
        <button class="cart-clear" @click="cart.clear()">{{ locale.t("admin.aoEntryChoose") }}</button>
      </div>
      <div class="cart-lines">
        <div v-for="line in cart.lines.value" :key="line.id" class="cart-line">
          <span class="cart-emoji">{{ line.signatureEmoji ?? "🍽️" }}</span>
          <div class="cart-line-main">
            <div class="cart-line-name">{{ line.name }}</div>
            <div v-if="line.options.length" class="cart-line-opts">{{ line.options.map((o) => `${o.groupKey}: ${o.value}`).join(", ") }}</div>
          </div>
          <div class="cart-qty">
            <button @click="cart.setQuantity(line.id, line.quantity - 1)">−</button>
            <span>{{ line.quantity }}</span>
            <button @click="cart.setQuantity(line.id, line.quantity + 1)">+</button>
          </div>
          <span class="cart-line-price">{{ locale.money(line.unitPrice * line.quantity) }}</span>
        </div>
      </div>
      <div class="cart-foot">
        <span class="cart-total">{{ locale.money(cart.subtotal.value) }}</span>
        <button class="cart-checkout" :disabled="!canOrder || submitting" @click="checkout">
          {{ submitting ? "…" : locale.t("admin.aoEntryCheckout") }}
        </button>
      </div>
    </aside>

    <ModifierSelector
      v-if="selectedItem"
      :item="selectedItem"
      :is-open="showModifiers"
      @close="showModifiers = false; selectedItem = null"
      @add-to-order="handleAddToOrder"
    />
  </div>
</template>

<style scoped>
.walk-in { display: flex; flex-direction: column; gap: 1.25rem; max-width: 1100px; }
.wi-head { display: flex; justify-content: space-between; align-items: flex-end; gap: 1rem; flex-wrap: wrap; }
.wi-controls { display: flex; align-items: flex-end; gap: 0.75rem; flex-wrap: wrap; }
.seg { display: inline-flex; border: 1px solid #E8E8E4; border-radius: 8px; overflow: hidden; }
.seg-btn { border: none; background: #fff; color: #6B6B6B; padding: 8px 14px; font: 600 12px inherit; cursor: pointer; text-transform: capitalize; }
.seg-btn.on { background: #2C2C2C; color: #fff; }
.seg-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.wi-cart { min-height: 44px; padding: 0 1rem; border: none; border-radius: 8px; background: #2C2C2C; color: #fff; font-weight: 600; font-size: 0.95rem; cursor: pointer; display: inline-flex; gap: 0.4rem; align-items: center; }
.wi-cart:disabled { opacity: 0.4; cursor: not-allowed; }
.wi-fields { display: flex; gap: 1rem; flex-wrap: wrap; }
.field { display: flex; flex-direction: column; gap: 0.25rem; font-size: 0.75rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; color: #6B6B6B; }
.field select, .field input { min-height: 44px; padding: 0 0.75rem; border: 1px solid #E8E8E4; border-radius: 8px; font-size: 0.95rem; background: #fff; min-width: 10rem; color: #2c2c2c; }
.wi-placed { background: #ecfdf3; color: #15803d; border: 1px solid #bbf7d0; border-radius: 8px; padding: 0.75rem 1rem; font-weight: 600; margin: 0; }
.wi-hint { color: #6b6b6b; font-style: italic; margin: 0; }
.wi-menu { min-height: 200px; }
.wi-menu.locked { opacity: 0.45; pointer-events: none; filter: grayscale(0.3); }
.wi-empty { color: #6B6B6B; }
.wi-cart-panel { border: 1px solid #E8E8E4; border-radius: 12px; background: #fff; padding: 1rem; display: flex; flex-direction: column; gap: 0.75rem; }
.cart-head { display: flex; justify-content: space-between; align-items: center; }
.cart-clear { border: none; background: none; color: #6B6B6B; cursor: pointer; font-size: 0.8rem; text-decoration: underline; }
.cart-lines { display: flex; flex-direction: column; gap: 0.5rem; max-height: 320px; overflow-y: auto; }
.cart-line { display: flex; align-items: center; gap: 0.6rem; padding: 0.5rem; border-radius: 10px; background: color-mix(in srgb, var(--color-fulala-red, #E83636) 5%, transparent); }
.cart-emoji { font-size: 1.3rem; }
.cart-line-main { flex: 1; min-width: 0; }
.cart-line-name { font-size: 0.9rem; font-weight: 600; color: #2c2c2c; }
.cart-line-opts { font-size: 0.72rem; color: #6B6B6B; }
.cart-qty { display: flex; align-items: center; gap: 0.35rem; }
.cart-qty button { width: 28px; height: 28px; border: none; border-radius: 50%; background: #fff; cursor: pointer; font-weight: 700; color: #2c2c2c; box-shadow: 0 1px 2px rgba(0,0,0,0.08); }
.cart-qty span { min-width: 1.25rem; text-align: center; font-weight: 600; }
.cart-line-price { font-weight: 700; color: #2c2c2c; white-space: nowrap; }
.cart-foot { display: flex; justify-content: space-between; align-items: center; padding-top: 0.75rem; border-top: 1px solid #E8E8E4; }
.cart-total { font-weight: 700; font-size: 1.05rem; color: #2c2c2c; }
.cart-checkout { padding: 0.6rem 1.25rem; border: none; border-radius: 8px; background: #2C2C2C; color: #fff; font-weight: 600; font-size: 0.95rem; cursor: pointer; }
.cart-checkout:disabled { opacity: 0.5; cursor: not-allowed; }
</style>
