<script setup lang="ts">
// ============================================================================
// Order status tracker (Milestone D) — after placing an order the guest lands
// here to watch it advance through the kitchen in real time: received →
// cooking → ready → served. Faithful port of reference web-menu OrderStatus.
// Polls /api/orders/:id (no auth: the order UUID is the bearer secret).
// ============================================================================
import { useLocale } from "~/composables/useLocale.ts";

definePageMeta({ layout: "ordering" });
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

// Map the stored status onto the four tracker stages.
function stageIndex(status: string): number {
  if (status === "ready" || status === "collected") return 2;
  if (status === "served") return 3;
  if (status === "preparing") return 1;
  return 0; // pending / confirmed / new
}
const activeIndex = computed(() => stageIndex(order.value?.status ?? "new"));
const isReady = computed(() => order.value?.status === "ready");

const headlines = computed(() => {
  const i = activeIndex.value;
  return [
    { title: locale.t("tracker.new"), sub: locale.t("tracker.newSub") },
    { title: locale.t("tracker.preparing"), sub: locale.t("tracker.preparingSub") },
    { title: locale.t("tracker.ready"), sub: locale.t("tracker.readySub") },
    { title: locale.t("tracker.served"), sub: locale.t("tracker.servedSub") },
  ][i];
});

// Human order reference, e.g. "Q47". Falls back to the id until a number exists.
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
    // Stop polling once the order is terminal.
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
function newOrder() { router.push("/menu"); }
</script>

<template>
  <div class="status" :class="{ 'is-ready': isReady }">
    <div v-if="loading" class="status-card p-8 text-center">
      <div class="spinner mx-auto mb-4" />
      <p class="muted">{{ locale.t("tracker.loading") }}</p>
    </div>

    <div v-else-if="error" class="status-card p-8 text-center">
      <p class="muted">Order not found.</p>
      <button class="cta mt-4" @click="newOrder">{{ locale.t("tracker.newOrder") }}</button>
    </div>

    <div v-else-if="order" class="status-card">
      <header class="status-head">
        <span class="brand">FULALA</span>
        <span class="ref">{{ refLabel }}</span>
      </header>

      <div class="hero" aria-live="polite">
        <div class="hero-icon" :class="{ pulse: isReady }">{{ STEPS[activeIndex]?.icon ?? "📝" }}</div>
        <h1 class="hero-title">{{ headlines.title }}</h1>
        <p class="hero-sub">{{ headlines.sub }}</p>
        <span v-if="order.tableLabel" class="table-chip">{{ locale.t("tracker.table") }} {{ order.tableLabel }}</span>
      </div>

      <!-- Progress rail -->
      <ol class="rail" aria-label="Order progress">
        <li
          v-for="(step, i) in STEPS"
          :key="step.key"
          class="step"
          :class="{ done: i < activeIndex, current: i === activeIndex }"
          :aria-current="i === activeIndex ? 'step' : undefined"
        >
          <span class="node">{{ i < activeIndex ? "✓" : step.icon }}</span>
          <span class="step-label">{{ step.en }}</span>
        </li>
      </ol>

      <!-- Lines -->
      <section v-if="order.lines.length" class="lines">
        <div v-for="line in order.lines" :key="line.id" class="line">
          <span class="line-qty">{{ line.quantity }}×</span>
          <span class="line-name">{{ line.name }}</span>
          <span class="line-price">{{ locale.money(line.unitPrice * line.quantity) }}</span>
        </div>
        <div class="line total">
          <span class="line-name">{{ locale.t("tracker.total") }}</span>
          <span class="line-price">{{ locale.money(order.total) }}</span>
        </div>
      </section>

      <!-- Payment state -->
      <div class="pay-slot">
        <p v-if="order.refunded" class="refunded-badge">↩︎ {{ locale.t("tracker.refunded") }}</p>
        <p v-else-if="order.paid" class="paid-badge">✅ {{ locale.t("tracker.paid") }}</p>
      </div>

      <footer class="actions">
        <button class="btn primary" @click="newOrder">{{ locale.t("tracker.newOrder") }}</button>
      </footer>
    </div>
  </div>
</template>

<style scoped>
.status {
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
.status-card {
  width: 100%;
  max-width: 440px;
  background: var(--color-surface);
  border-radius: var(--radius-lg, 12px);
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.12);
  overflow: hidden;
  animation: cardIn 0.4s cubic-bezier(0.34, 1.56, 0.64, 1) both;
}
@keyframes cardIn {
  from { opacity: 0; transform: translateY(16px) scale(0.98); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
.status-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.75rem 1rem;
  border-bottom: 1px solid var(--color-border);
}
.brand { font-weight: 900; letter-spacing: 2px; font-size: 0.875rem; }
.ref { font-family: ui-monospace, monospace; font-size: 0.875rem; color: var(--color-text-muted); }
.hero { text-align: center; padding: 2rem 1rem 1.5rem; }
.hero-icon { font-size: 56px; line-height: 1; margin-bottom: 0.75rem; }
.hero-icon.pulse { animation: pulse 1.4s ease-in-out infinite; }
@keyframes pulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.12); } }
.hero-title { font-size: 1.5rem; font-weight: 700; margin: 0 0 0.25rem; color: var(--color-text); }
.is-ready .hero-title { color: var(--color-available, #16a34a); }
.hero-sub { margin: 0 0 0.75rem; color: var(--color-text-muted); }
.table-chip {
  display: inline-block; padding: 4px 12px; background: rgba(0, 0, 0, 0.05);
  border-radius: 20px; font-size: 0.875rem; font-weight: 600;
}
.rail {
  display: grid; grid-template-columns: repeat(4, 1fr);
  list-style: none; margin: 0; padding: 0 1rem 1.5rem; position: relative;
}
.step { display: flex; flex-direction: column; align-items: center; gap: 4px; position: relative; text-align: center; }
.step:not(:first-child)::before {
  content: ""; position: absolute; top: 18px; right: 50%; width: 100%; height: 2px;
  background: var(--color-border); z-index: 0;
}
.step.done::before, .step.current::before { background: var(--color-accent); }
.node {
  position: relative; z-index: 1; width: 36px; height: 36px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center; font-size: 16px;
  background: var(--color-surface); border: 2px solid var(--color-border); color: var(--color-text-muted);
  transition: background-color 0.4s ease, border-color 0.4s ease, transform 0.4s ease;
}
.step.done .node { background: var(--color-accent); border-color: var(--color-accent); color: #fff; }
.step.current .node {
  border-color: var(--color-accent); color: var(--color-accent);
  transform: scale(1.12); box-shadow: 0 0 0 4px color-mix(in srgb, var(--color-accent) 18%, transparent);
}
.is-ready .step.current .node {
  border-color: var(--color-available, #16a34a); color: var(--color-available, #16a34a);
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--color-available, #16a34a) 22%, transparent);
}
.step-label { font-size: 0.75rem; font-weight: 600; color: var(--color-text); }
.step.current .step-label { color: var(--color-accent); }
.is-ready .step.current .step-label { color: var(--color-available, #16a34a); }
.lines { padding: 1rem; border-top: 1px solid var(--color-border); display: flex; flex-direction: column; gap: 0.75rem; }
.line { display: flex; gap: 0.75rem; align-items: baseline; }
.line-qty { font-weight: 700; color: var(--color-text); min-width: 28px; }
.line-name { flex: 1; min-width: 0; font-weight: 600; }
.line-price { font-weight: 600; }
.line.total { border-top: 1px solid var(--color-border); padding-top: 0.75rem; font-size: 1.125rem; font-weight: 700; }
.pay-slot { padding: 1rem; border-top: 1px solid var(--color-border); }
.paid-badge { margin: 0; text-align: center; font-weight: 700; color: var(--color-available, #16a34a); }
.refunded-badge { margin: 0; text-align: center; font-weight: 700; color: var(--color-text-muted); }
.actions { display: flex; gap: 0.5rem; padding: 1rem; border-top: 1px solid var(--color-border); background: rgba(0, 0, 0, 0.02); }
.btn {
  flex: 1; min-height: 44px; padding: 0.75rem; border: none; border-radius: var(--radius-md, 8px);
  font-size: 1rem; font-weight: 600; cursor: pointer; transition: transform 0.2s ease;
}
.btn:active { transform: scale(0.98); }
.btn.primary { background: var(--color-accent); color: #fff; }
.spinner { width: 2rem; height: 2rem; border: 3px solid var(--color-border); border-top-color: var(--color-text); border-radius: 999px; animation: spin 0.8s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
.muted { color: var(--color-text-muted); }
.cta { padding: 0.6rem 1.25rem; border: none; border-radius: var(--radius-md, 8px); background: var(--color-text); color: var(--color-surface); font-weight: 600; cursor: pointer; }
@media (prefers-reduced-motion: reduce) { .status-card, .hero-icon.pulse, .node, .spinner { animation: none; transition: none; } }
</style>
