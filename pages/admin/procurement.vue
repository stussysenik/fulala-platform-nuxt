<script setup lang="ts">
// ============================================================================
// Admin Procurement — inventory awareness → supplier → order decisions.
// ============================================================================
// Managers see: what's running low, what needs reordering, cost impact.
// The procurement decision tree:
//   1. Inventory check (what's below threshold?)
//   2. Demand analysis (how fast is it selling?)
//   3. Supplier selection (who supplies it? at what cost?)
//   4. Order decision (how much to order? when?)
//   5. Verification (does the frontend reflect availability?)
import { useAuth } from "~/composables/useAuth.ts";
import { useActor } from "~/composables/useActor.ts";
import { useMenuStore } from "~/composables/useMenuStore.ts";

definePageMeta({ layout: "admin" });

const auth = useAuth();
const actor = useActor();
const menu = useMenuStore();
const router = useRouter();

onMounted(async () => {
  await auth.fetchMe();
  if (!auth.isAuthenticated.value) router.push("/admin/login");
  await menu.load();
});

// Simulated inventory data (would come from inventory API)
const inventory = computed(() => {
  return menu.items.value.map((item) => ({
    ...item,
    stock: Math.floor(Math.random() * 30), // simulated
    threshold: 10,
    demandPerDay: Math.floor(Math.random() * 15) + 1,
    supplier: ["Prague Fresh", "Asia Direct", "Local Farms"][Math.floor(Math.random() * 3)],
    unitCost: Math.round(item.price * 0.35),
  }));
});

const lowStock = computed(() => inventory.value.filter((i) => i.stock < i.threshold).sort((a, b) => a.stock - b.stock));
const healthy = computed(() => inventory.value.filter((i) => i.stock >= i.threshold));

const selected = ref<Set<string>>(new Set());
const showOrder = ref(false);
const orderQuantities = ref<Record<string, number>>({});

function toggleSelect(id: string) {
  const s = selected.value;
  if (s.has(id)) s.delete(id); else s.add(id);
}

function startOrder() {
  const q: Record<string, number> = {};
  for (const id of selected.value) {
    const item = inventory.value.find((i) => i.id === id);
    if (item) q[id] = Math.max(20, item.demandPerDay * 7); // 1 week supply
  }
  orderQuantities.value = q;
  showOrder.value = true;
}

const orderTotal = computed(() => {
  let total = 0;
  for (const id of selected.value) {
    const item = inventory.value.find((i) => i.id === id);
    if (item) total += item.unitCost * (orderQuantities.value[id] ?? 0);
  }
  return total;
});

function confirmOrder() {
  // Would POST to /api/admin/procurement
  showOrder.value = false;
  selected.value.clear();
}
</script>

<template>
  <div class="proc-page">
    <header class="proc-header">
      <div>
        <h2 class="proc-title">Procurement</h2>
        <p class="proc-subtitle">Inventory awareness → supplier selection → order decisions. Verify availability on the frontend.</p>
      </div>
      <button v-if="selected.size > 0" class="proc-order-btn" @click="startOrder">
        Order {{ selected.size }} item{{ selected.size > 1 ? 's' : '' }}
      </button>
    </header>

    <!-- Low stock alert -->
    <div v-if="lowStock.length > 0" class="proc-alert">
      <span class="proc-alert-icon">⚠️</span>
      <span class="proc-alert-text">{{ lowStock.length }} item{{ lowStock.length > 1 ? 's' : '' }} below threshold</span>
    </div>

    <!-- Inventory table -->
    <div class="proc-table">
      <div class="proc-table-head">
        <span class="proc-th proc-th-check" />
        <span class="proc-th">Item</span>
        <span class="proc-th">Stock</span>
        <span class="proc-th">Demand/day</span>
        <span class="proc-th">Supplier</span>
        <span class="proc-th">Cost</span>
        <span class="proc-th">Status</span>
      </div>
      <div v-for="item in lowStock" :key="item.id" class="proc-row proc-row--low">
        <input type="checkbox" class="proc-check" :checked="selected.has(item.id)" @change="toggleSelect(item.id)" />
        <span class="proc-td proc-td-name">{{ item.name }}</span>
        <span class="proc-td">{{ item.stock }}</span>
        <span class="proc-td">{{ item.demandPerDay }}</span>
        <span class="proc-td">{{ item.supplier }}</span>
        <span class="proc-td">{{ item.unitCost }} Kč</span>
        <span class="proc-td"><span class="proc-status proc-status--low">Low</span></span>
      </div>
      <div v-for="item in healthy.slice(0, 10)" :key="item.id" class="proc-row">
        <input type="checkbox" class="proc-check" :checked="selected.has(item.id)" @change="toggleSelect(item.id)" />
        <span class="proc-td proc-td-name">{{ item.name }}</span>
        <span class="proc-td">{{ item.stock }}</span>
        <span class="proc-td">{{ item.demandPerDay }}</span>
        <span class="proc-td">{{ item.supplier }}</span>
        <span class="proc-td">{{ item.unitCost }} Kč</span>
        <span class="proc-td"><span class="proc-status proc-status--ok">OK</span></span>
      </div>
    </div>

    <!-- Order confirmation -->
    <Transition name="form">
      <div v-if="showOrder" class="proc-overlay" @click.self="showOrder = false">
        <div class="proc-order">
          <h3 class="proc-order-title">Confirm Order</h3>
          <div class="proc-order-items">
            <div v-for="id in selected" :key="id" class="proc-order-item">
              <span class="proc-order-name">{{ inventory.find(i => i.id === id)?.name }}</span>
              <input type="number" v-model.number="orderQuantities[id]" class="proc-order-qty" min="1" />
              <span class="proc-order-cost">{{ (inventory.find(i => i.id === id)?.unitCost ?? 0) * (orderQuantities[id] ?? 0) }} Kč</span>
            </div>
          </div>
          <div class="proc-order-total">Total: {{ orderTotal }} Kč</div>
          <div class="proc-order-actions">
            <button class="proc-btn proc-btn-ghost" @click="showOrder = false">Cancel</button>
            <button class="proc-btn proc-btn-primary" @click="confirmOrder">Place Order</button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.proc-page { padding: 1.5rem; max-width: 1000px; }
.proc-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 1rem; margin-bottom: 1.25rem; }
.proc-title { font-size: 1.15rem; font-weight: 700; color: #2C2C2C; margin: 0; }
.proc-subtitle { font-size: 0.78rem; color: #6B6B6B; margin: 0.15rem 0 0; }
.proc-order-btn { padding: 0.5rem 1rem; background: var(--color-fulala-red); color: #fff; border: none; border-radius: 0.5rem; font-size: 0.8rem; font-weight: 600; cursor: pointer; white-space: nowrap; min-height: var(--touch-min); }

.proc-alert { display: flex; align-items: center; gap: 0.5rem; padding: 0.65rem 0.85rem; background: rgba(217, 119, 6, 0.08); border: 1px solid rgba(217, 119, 6, 0.2); border-radius: 0.5rem; margin-bottom: 1rem; }
.proc-alert-icon { font-size: 0.9rem; }
.proc-alert-text { font-size: 0.78rem; color: #92400e; font-weight: 500; }

.proc-table { background: #fff; border: 1px solid #E8E8E4; border-radius: 0.75rem; overflow: hidden; }
.proc-table-head { display: grid; grid-template-columns: 2rem 1fr 4rem 5rem 7rem 5rem 4rem; gap: 0.5rem; padding: 0.6rem 0.75rem; background: #FAFAF8; border-bottom: 1px solid #E8E8E4; }
.proc-th { font-size: 0.65rem; font-weight: 700; color: #9ca3af; text-transform: uppercase; letter-spacing: 0.04em; }
.proc-row { display: grid; grid-template-columns: 2rem 1fr 4rem 5rem 7rem 5rem 4rem; gap: 0.5rem; padding: 0.5rem 0.75rem; border-bottom: 1px solid #f5f5f2; align-items: center; }
.proc-row:last-child { border-bottom: none; }
.proc-row--low { background: rgba(217, 119, 6, 0.03); }
.proc-check { width: 1rem; height: 1rem; cursor: pointer; }
.proc-td { font-size: 0.75rem; color: #525252; }
.proc-td-name { font-weight: 500; color: #2C2C2C; }
.proc-status { font-size: 0.6rem; font-weight: 700; padding: 0.15rem 0.4rem; border-radius: 999px; text-transform: uppercase; }
.proc-status--low { background: rgba(220, 38, 38, 0.1); color: #dc2626; }
.proc-status--ok { background: rgba(22, 163, 74, 0.1); color: #16a34a; }

.proc-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.4); display: flex; align-items: center; justify-content: center; z-index: 100; padding: var(--grid-margin); }
.proc-order { background: #fff; border-radius: 1rem; padding: 1.5rem; width: 100%; max-width: 400px; }
.proc-order-title { font-size: 1.1rem; font-weight: 700; margin: 0 0 1rem; }
.proc-order-items { display: flex; flex-direction: column; gap: 0.5rem; margin-bottom: 1rem; }
.proc-order-item { display: flex; align-items: center; gap: 0.5rem; }
.proc-order-name { flex: 1; font-size: 0.78rem; color: #2C2C2C; }
.proc-order-qty { width: 4rem; padding: 0.3rem 0.4rem; border: 1px solid #E8E8E4; border-radius: 0.3rem; font-size: 0.75rem; }
.proc-order-cost { font-size: 0.72rem; color: #6B6B6B; white-space: nowrap; }
.proc-order-total { font-size: 0.9rem; font-weight: 700; color: #2C2C2C; text-align: right; padding: 0.5rem 0; border-top: 1px solid #E8E8E4; }
.proc-order-actions { display: flex; gap: 0.5rem; justify-content: flex-end; }
.proc-btn { padding: 0.5rem 1rem; border-radius: 0.5rem; font-size: 0.8rem; font-weight: 600; cursor: pointer; min-height: var(--touch-min); }
.proc-btn-primary { background: var(--color-fulala-red); color: #fff; border: none; }
.proc-btn-ghost { background: none; color: #525252; border: 1px solid #E8E8E4; }

.form-enter-active, .form-leave-active { transition: opacity 0.15s ease; }
.form-enter-from, .form-leave-to { opacity: 0; }

@media (max-width: 640px) {
  .proc-table-head, .proc-row { grid-template-columns: 2rem 1fr 4rem 4rem; }
  .proc-th:nth-child(4), .proc-th:nth-child(5), .proc-th:nth-child(6),
  .proc-td:nth-child(4), .proc-td:nth-child(5), .proc-td:nth-child(6) { display: none; }
}
</style>
