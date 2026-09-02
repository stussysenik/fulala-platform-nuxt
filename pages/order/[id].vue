<script setup lang="ts">
// Order status tracker — after placing an order the guest lands
// here to watch it advance through the kitchen in real time.
definePageMeta({ layout: "ordering" });
import { useLocale } from "~/composables/useLocale.ts";

const locale = useLocale();
const route = useRoute();
const id = route.params.id as string;

interface OrderLine { id: string; name: string; quantity: number; unitPrice: number; options: unknown[] }
interface OrderStatus {
  id: string; status: string; channel: string; dailyNumber: number | null;
  dayKey: string | null; tableLabel: string | null;
  lines: OrderLine[]; subtotal: number; tax: number; total: number;
  createdAt: number; paid: boolean; refunded: boolean;
}

const STEPS = [
  { key: "new", icon: "📝", en: "Received", cs: "Přijato" },
  { key: "preparing", icon: "🍳", en: "Cooking", cs: "Vaříme" },
  { key: "ready", icon: "🔔", en: "Ready", cs: "Hotovo" },
  { key: "served", icon: "✨", en: "Served", cs: "Podáno" },
] as const;

const order = ref<OrderStatus | null>(null);
const loading = ref(true);
const error = ref(false);
let timer: ReturnType<typeof setInterval> | undefined;

function stageIndex(status: string): number {
  if (status === "ready" || status === "collected") return 2;
  if (status === "served") return 3;
  if (status === "preparing") return 1;
  return 0;
}
const activeIndex = computed(() => stageIndex(order.value?.status ?? "new"));
const isReady = computed(() => order.value?.status === "ready");
const isServed = computed(() => order.value?.status === "served" || order.value?.status === "collected");

const headlines = computed(() => {
  const i = activeIndex.value;
  return [
    { title: "Received", sub: "Your order has been sent to the kitchen" },
    { title: "Cooking", sub: "The kitchen is preparing your dishes" },
    { title: "Ready", sub: "Your order is ready to be served" },
    { title: "Served", sub: "Enjoy your meal!" },
  ][i];
});

const refLabel = computed(() => {
  const o = order.value;
  if (!o) return "···";
  if (o.dailyNumber == null) return o.id.slice(0, 6).toUpperCase();
  const prefix = o.channel === "special" ? "SP" : "Q";
  return `${prefix}${o.dailyNumber}`;
});

async function load() {
  try {
    order.value = await $fetch<OrderStatus>(`/api/orders/${id}`);
    error.value = false;
    if (["served", "collected", "cancelled"].includes(order.value.status)) {
      if (timer) clearInterval(timer);
    }
  } catch {
    error.value = true;
    if (timer) clearInterval(timer);
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  load();
  timer = setInterval(load, 5000);
});
onUnmounted(() => { if (timer) clearInterval(timer); });

const router = useRouter();
function newOrder() { router.push("/order"); }
</script>

<template>
  <div class="tracker" :class="{ 'is-ready': isReady, 'is-served': isServed }">
    <!-- Loading -->
    <div v-if="loading" class="tracker-card">
      <div class="tracker-loading">
        <div class="tracker-spinner" />
        <p class="muted">Loading order…</p>
      </div>
    </div>

    <!-- Error -->
    <div v-else-if="error" class="tracker-card">
      <div class="tracker-error">
        <p class="muted">Order not found.</p>
        <button class="tracker-cta" @click="newOrder">Start new order</button>
      </div>
    </div>

    <!-- Order -->
    <div v-else-if="order" class="tracker-card">
      <!-- Header -->
      <div class="tracker-header">
        <span class="tracker-brand">FULALA</span>
        <span class="tracker-ref">{{ refLabel }}</span>
      </div>

      <!-- Hero -->
      <div class="tracker-hero">
        <div class="tracker-icon" :class="{ pulse: isReady }">
          {{ STEPS[activeIndex]?.icon ?? "📝" }}
        </div>
        <h1 class="tracker-title">{{ headlines.title }}</h1>
        <p class="tracker-sub">{{ headlines.sub }}</p>
        <span v-if="order.tableLabel" class="tracker-table">Table {{ order.tableLabel }}</span>
      </div>

      <!-- Progress -->
      <ol class="tracker-rail">
        <li
          v-for="(step, i) in STEPS"
          :key="step.key"
          class="tracker-step"
          :class="{ done: i < activeIndex, current: i === activeIndex }"
        >
          <span class="tracker-node">
            <template v-if="i < activeIndex">✓</template>
            <template v-else>{{ step.icon }}</template>
          </span>
          <span class="tracker-step-label">{{ step.en }}</span>
        </li>
      </ol>

      <!-- Lines -->
      <section v-if="order.lines.length" class="tracker-lines">
        <div v-for="line in order.lines" :key="line.id" class="tracker-line">
          <span class="tracker-line-qty">{{ line.quantity }}×</span>
          <span class="tracker-line-name">{{ line.name }}</span>
          <span class="tracker-line-price">{{ locale.money(line.unitPrice * line.quantity) }}</span>
        </div>
        <div class="tracker-line tracker-line-total">
          <span class="tracker-line-name">Total</span>
          <span class="tracker-line-price">{{ locale.money(order.total) }}</span>
        </div>
      </section>

      <!-- Payment state -->
      <div v-if="order.refunded" class="tracker-badge tracker-badge-refunded">↩︎ Refunded</div>
      <div v-else-if="order.paid" class="tracker-badge tracker-badge-paid">✅ Paid</div>

      <!-- Action -->
      <button class="tracker-btn" @click="newOrder">Order more</button>
    </div>
  </div>
</template>

<style scoped>
.tracker {
  position: fixed;
  inset: 0;
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  background: var(--color-bg);
  overflow-y: auto;
}
.tracker-card {
  width: 100%;
  max-width: 420px;
  background: var(--color-surface);
  border-radius: 1.5rem;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.1);
  overflow: hidden;
  animation: card-in 0.4s cubic-bezier(0.34, 1.56, 0.64, 1) both;
}
@keyframes card-in {
  from { opacity: 0; transform: translateY(20px) scale(0.97); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

/* Loading */
.tracker-loading {
  text-align: center;
  padding: 3rem 1.5rem;
}
.tracker-spinner {
  width: 2.5rem;
  height: 2.5rem;
  border: 3px solid var(--color-border);
  border-top-color: var(--color-accent);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
  margin: 0 auto 1rem;
}
@keyframes spin { to { transform: rotate(360deg); } }

/* Error */
.tracker-error {
  text-align: center;
  padding: 3rem 1.5rem;
}

/* Header */
.tracker-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem 1.25rem;
  border-bottom: 1px solid var(--color-border);
}
.tracker-brand {
  font-weight: 900;
  letter-spacing: 3px;
  font-size: 0.85rem;
}
.tracker-ref {
  font-family: ui-monospace, monospace;
  font-size: 0.85rem;
  color: var(--color-text-muted);
  font-weight: 600;
}

/* Hero */
.tracker-hero {
  text-align: center;
  padding: 2.5rem 1.5rem 2rem;
}
.tracker-icon {
  font-size: 3.5rem;
  line-height: 1;
  margin-bottom: 1rem;
}
.tracker-icon.pulse {
  animation: pulse 1.4s ease-in-out infinite;
}
@keyframes pulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.15); } }
.tracker-title {
  font-size: 1.5rem;
  font-weight: 800;
  margin: 0 0 0.35rem;
  color: var(--color-text);
  letter-spacing: -0.01em;
}
.is-ready .tracker-title { color: var(--color-available); }
.is-served .tracker-title { color: var(--color-accent); }
.tracker-sub {
  margin: 0 0 0.75rem;
  color: var(--color-text-muted);
  font-size: 0.9rem;
}
.tracker-table {
  display: inline-block;
  padding: 0.3rem 0.85rem;
  background: rgba(0, 0, 0, 0.04);
  border-radius: 999px;
  font-size: 0.8rem;
  font-weight: 700;
}

/* Progress rail */
.tracker-rail {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  list-style: none;
  margin: 0;
  padding: 0 1.25rem 2rem;
  position: relative;
}
.tracker-step {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.4rem;
  position: relative;
  text-align: center;
}
.tracker-step:not(:first-child)::before {
  content: "";
  position: absolute;
  top: 20px;
  right: 50%;
  width: 100%;
  height: 2px;
  background: var(--color-border);
  z-index: 0;
  transition: background 0.4s ease;
}
.tracker-step.done::before,
.tracker-step.current::before {
  background: var(--color-accent);
}
.tracker-node {
  position: relative;
  z-index: 1;
  width: 42px;
  height: 42px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  background: var(--color-surface);
  border: 2px solid var(--color-border);
  color: var(--color-text-muted);
  transition: all 0.4s ease;
}
.tracker-step.done .tracker-node {
  background: var(--color-accent);
  border-color: var(--color-accent);
  color: #fff;
}
.tracker-step.current .tracker-node {
  border-color: var(--color-accent);
  color: var(--color-accent);
  transform: scale(1.12);
  box-shadow: 0 0 0 6px color-mix(in srgb, var(--color-accent) 15%, transparent);
}
.is-ready .tracker-step.current .tracker-node {
  border-color: var(--color-available);
  color: var(--color-available);
  box-shadow: 0 0 0 6px color-mix(in srgb, var(--color-available) 18%, transparent);
}
.tracker-step-label {
  font-size: 0.7rem;
  font-weight: 700;
  color: var(--color-text);
  letter-spacing: 0.02em;
}
.tracker-step.current .tracker-step-label {
  color: var(--color-accent);
}
.is-ready .tracker-step.current .tracker-step-label {
  color: var(--color-available);
}

/* Lines */
.tracker-lines {
  padding: 1.25rem;
  border-top: 1px solid var(--color-border);
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}
.tracker-line {
  display: flex;
  gap: 0.75rem;
  align-items: baseline;
}
.tracker-line-qty {
  font-weight: 700;
  color: var(--color-text);
  min-width: 28px;
  font-size: 0.85rem;
}
.tracker-line-name {
  flex: 1;
  min-width: 0;
  font-weight: 600;
  font-size: 0.9rem;
}
.tracker-line-price {
  font-weight: 700;
  font-size: 0.9rem;
  font-variant-numeric: tabular-nums;
}
.tracker-line-total {
  border-top: 1px solid var(--color-border);
  padding-top: 0.6rem;
  margin-top: 0.1rem;
  font-size: 1.05rem;
}

/* Badge */
.tracker-badge {
  margin: 0 1.25rem;
  padding: 0.6rem;
  text-align: center;
  font-weight: 700;
  font-size: 0.85rem;
  border-radius: 0.75rem;
}
.tracker-badge-paid {
  background: rgba(22, 163, 74, 0.1);
  color: var(--color-available);
}
.tracker-badge-refunded {
  background: rgba(107, 107, 107, 0.1);
  color: var(--color-text-muted);
}

/* Button */
.tracker-btn {
  width: calc(100% - 2.5rem);
  margin: 1.25rem;
  padding: 0.9rem;
  border: none;
  border-radius: 1rem;
  background: var(--color-accent);
  color: #fff;
  font-size: 1rem;
  font-weight: 700;
  cursor: pointer;
  transition: transform 0.15s ease, box-shadow 0.2s ease;
  box-shadow: 0 4px 15px rgba(37, 99, 235, 0.2);
}
.tracker-btn:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 20px rgba(37, 99, 235, 0.3);
}
.tracker-btn:active {
  transform: scale(0.98);
}

/* Shared */
.muted { color: var(--color-text-muted); }
.tracker-cta {
  padding: 0.6rem 1.25rem;
  border: none;
  border-radius: 0.75rem;
  background: var(--color-text);
  color: var(--color-surface);
  font-weight: 700;
  cursor: pointer;
  margin-top: 1rem;
}

@media (prefers-reduced-motion: reduce) {
  .tracker-card { animation: none; }
  .tracker-icon.pulse { animation: none; }
  .tracker-spinner { animation: none; }
}
</style>
