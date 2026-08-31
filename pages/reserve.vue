<script setup lang="ts">
// ============================================================================
// Reserve — full reservation + pre-order + payment flow. Faithful port of the
// reference web-menu reserve/+page.svelte. Guest state machine:
//   form -> (confirm dialog) -> holding -> [paying] -> done
// The binding mutation (POST /api/reservations) holds a table and seeds an active
// pre-order re-priced server-side. Payment rails (Stripe/Qerko) are STUBBED
// here (Milestone E territory) — the pay step shows the tender choice and a
// confirmed/cancelled outcome without a live rail.
// ============================================================================
definePageMeta({ layout: "ordering" });

import { ref, computed, watch, onMounted } from "vue";
import { useLocale } from "~/composables/useLocale.ts";
import { calendarForRange, type CalendarDay, type Committed, type ScheduleConfig } from "~/utils/slots.ts";
import ReserveCalendar from "~/components/ReserveCalendar.vue";
import LanguageToggle from "~/components/LanguageToggle.vue";
import type { MenuItem } from "~/utils/types.ts";

const locale = useLocale();

// --- view window: a rolling fortnight starting today (Prague wall clock) ----
function isoToday(): string {
  return new Date().toISOString().slice(0, 10);
}
function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const start = isoToday();
const end = addDays(start, 13);

// --- live availability query (once per window) + pure projection ------------
const loading = ref(true);
const schedule = ref<ScheduleConfig | null>(null);
const days = ref<CalendarDay[]>([]);
const selected = ref<{ date: string; time: string } | null>(null);

async function loadCalendar() {
  loading.value = true;
  try {
    const res = await $fetch<{ cfg: ScheduleConfig | null; reservations: [string, number][]; orders: [string, number][] }>(
      "/api/reservations/calendar",
      { query: { start, end } },
    );
    schedule.value = res.cfg;
    if (!res.cfg) { days.value = []; return; }
    const committed: Committed = {
      reservations: new Map(res.reservations),
      orders: new Map(res.orders),
    };
    days.value = calendarForRange(start, end, res.cfg, committed);
  } finally {
    loading.value = false;
  }
}
onMounted(loadCalendar);

// --- guest + party form state ----------------------------------------------
const partySize = ref(2);
const guestName = ref("");
const phone = ref("");
const email = ref("");
const notes = ref("");

// --- pre-order: the dishes the guest is reserving the table FOR -------------
const { data: menu } = await useFetch<{ category: { id: string }; items: MenuItem[] }[]>("/api/menu");
const menuItems = computed(() => menu.value?.flatMap((c) => c.items) ?? []);
const cart = ref<{ menuItemId: string; name: string; quantity: number; unitPrice: number }[]>([]);
const cartTotal = computed(() => cart.value.reduce((s, l) => s + l.unitPrice * l.quantity, 0));

function addToList(item: MenuItem) {
  const existing = cart.value.find((l) => l.menuItemId === item.id);
  if (existing) {
    cart.value = cart.value.map((l) => (l.menuItemId === item.id ? { ...l, quantity: l.quantity + 1 } : l));
  } else {
    cart.value = [...cart.value, { menuItemId: item.id, name: item.name, quantity: 1, unitPrice: item.price }];
  }
}
function removeFromList(menuItemId: string) {
  cart.value = cart.value.filter((l) => l.menuItemId !== menuItemId);
}

// --- flow phases -----------------------------------------------------------
type Phase = "form" | "holding" | "paying" | "done";
const phase = ref<Phase>("form");
const heldReservationId = ref<string | null>(null);
const heldOrderId = ref<string | null>(null);
const heldTotal = ref(0);
const showConfirm = ref(false);
const submitting = ref(false);
const errorMsg = ref("");

// tender choice (STUBBED rails)
const tender = ref<"card" | "qerko" | null>(null);
const payPhase = ref<"idle" | "preparing" | "ready" | "confirming" | "error">("idle");
const qerkoCode = ref("");

function fmtWhen(date: string, time: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  const weekday = d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
  return `${weekday} · ${time}`;
}

function openConfirm() {
  if (!selected.value) return;
  showConfirm.value = true;
}

async function confirm() {
  if (!selected.value) return;
  submitting.value = true;
  errorMsg.value = "";
  try {
    const res = await $fetch<{ reservationId: string; orderId: string | null; total: number }>(
      "/api/reservations",
      {
        method: "POST",
        body: {
          date: selected.value.date,
          timeSlot: selected.value.time,
          partySize: partySize.value,
          guestName: guestName.value,
          phone: phone.value,
          email: email.value,
          notes: notes.value,
          items: cart.value.map((l) => ({ menuItemId: l.menuItemId, quantity: l.quantity })),
        },
      },
    );
    heldReservationId.value = res.reservationId;
    heldOrderId.value = res.orderId;
    heldTotal.value = res.total;
    showConfirm.value = false;
    if (res.total <= 0) { phase.value = "done"; return; } // no pre-order → held only
    phase.value = "paying";
    tender.value = null;
  } catch (e: unknown) {
    const data = (e as { data?: { data?: { code?: string } } })?.data?.data;
    errorMsg.value = data?.code === "slot_full" ? locale.t("reserve.slotFullBody") : locale.t("reserve.errorBody");
    phase.value = "form";
    showConfirm.value = false;
  } finally {
    submitting.value = false;
  }
}

// --- STUBBED payment step --------------------------------------------------
// The reference mounts a live Stripe PaymentElement / publishes a Qerko bill.
// Here we simulate the tender choice and a confirmed outcome so the flow can be
// click-through verified without a payment backend.
async function chooseCard() {
  tender.value = "card";
  payPhase.value = "preparing";
  await new Promise((r) => setTimeout(r, 400));
  payPhase.value = "ready";
}
async function chooseQerko() {
  tender.value = "qerko";
  payPhase.value = "preparing";
  await new Promise((r) => setTimeout(r, 400));
  qerkoCode.value = "QK-" + Math.random().toString(36).slice(2, 8).toUpperCase();
  payPhase.value = "ready";
}
async function confirmPayment() {
  payPhase.value = "confirming";
  await new Promise((r) => setTimeout(r, 500));
  payPhase.value = "idle";
  phase.value = "done";
}
async function cancelHeld() {
  if (heldReservationId.value) {
    await $fetch("/api/reservations/cancel", { method: "POST", body: { reservationId: heldReservationId.value } });
  }
  heldReservationId.value = null;
  heldOrderId.value = null;
  phase.value = "form";
}

function reset() {
  selected.value = null;
  guestName.value = ""; phone.value = ""; email.value = ""; notes.value = "";
  cart.value = [];
  heldReservationId.value = null; heldOrderId.value = null; heldTotal.value = 0;
  phase.value = "form";
  errorMsg.value = ""; payPhase.value = "idle";
  tender.value = null; qerkoCode.value = "";
}

// re-project calendar when the window loads so a held slot shows full
watch(loading, () => { if (!loading.value) void loadCalendar(); });
</script>

<template>
  <div class="reserve-page">
    <header class="reserve-header">
      <a href="/" class="logo">FULALA</a>
      <LanguageToggle />
    </header>

    <main class="reserve-content">
      <!-- done -->
      <div v-if="phase === 'done'" class="result success" role="status">
        <h2>{{ locale.t("reserve.successTitle") }}</h2>
        <p>{{ locale.t("reserve.successBody") }}</p>
        <button class="btn-primary" @click="reset">{{ locale.t("reserve.done") }}</button>
      </div>

      <!-- paying (STUBBED rails) -->
      <section v-else-if="phase === 'paying'" class="picker">
        <h1>{{ locale.t("reserve.payTitle") }}</h1>
        <p class="subtitle">
          {{ locale.t("reserve.paySubtitle") }}:
          <strong>{{ locale.money(heldTotal) }}</strong>
        </p>
        <p v-if="errorMsg" class="pay-error" role="alert">{{ errorMsg }}</p>

        <!-- tender choice -->
        <div v-if="tender === null" class="tender-choice" role="group" :aria-label="locale.t('reserve.payTitle')">
          <button type="button" class="tender-btn" @click="chooseCard">
            <span class="tender-label">{{ locale.t("reserve.tenderCard") }}</span>
          </button>
          <button type="button" class="tender-btn" @click="chooseQerko">
            <span class="tender-label">{{ locale.t("reserve.tenderQerko") }}</span>
          </button>
        </div>

        <div v-if="tender === 'card'" class="pay-form">
          <p v-if="payPhase === 'preparing'" class="pay-status">{{ locale.t("reserve.payPreparing") }}</p>
          <template v-else>
            <div class="element-stub" />
            <button v-if="payPhase === 'ready' || payPhase === 'confirming'" type="button" class="btn-primary"
              @click="confirmPayment" :disabled="payPhase === 'confirming'">
              {{ payPhase === "confirming" ? locale.t("reserve.submitting") : locale.t("reserve.payConfirm") }}
            </button>
          </template>
        </div>

        <div v-else-if="tender === 'qerko'" class="pay-form qerko">
          <p v-if="payPhase === 'preparing'" class="pay-status">{{ locale.t("reserve.payPreparing") }}</p>
          <template v-else>
            <p class="pay-status">{{ locale.t("reserve.qerkoWaiting") }}</p>
            <p class="qr-code">{{ qerkoCode }}</p>
          </template>
        </div>

        <button type="button" class="btn-link" @click="cancelHeld">{{ locale.t("reserve.confirmCancel") }}</button>
      </section>

      <!-- form -->
      <section v-else class="picker">
        <h1>{{ locale.t("reserve.title") }}</h1>
        <p class="subtitle">{{ locale.t("reserve.subtitle") }}</p>

        <div v-if="loading" class="hint">{{ locale.t("reserve.pickTimeFirst") }}</div>
        <ReserveCalendar v-else :days="days" :selected="selected" @select="selected = $event" />

        <p v-if="errorMsg && phase === 'form'" class="pay-error" role="alert">{{ errorMsg }}</p>

        <div v-if="selected">
          <!-- pre-order -->
          <div class="preorder">
            <h2 class="preorder-title">{{ locale.t("reserve.preorderTitle") }}</h2>
            <ul v-if="cart.length > 0" class="cart" role="list">
              <li v-for="line in cart" :key="line.menuItemId" class="cart-line">
                <span class="cart-name">{{ line.quantity }}× {{ line.name }}</span>
                <span class="cart-price">{{ locale.money(line.unitPrice * line.quantity) }}</span>
                <button type="button" class="cart-remove" :aria-label="locale.t('reserve.removeItem')"
                  @click="removeFromList(line.menuItemId)">✕</button>
              </li>
            </ul>
            <p v-if="cart.length > 0" class="cart-total">
              {{ locale.t("reserve.total") }}: <strong>{{ locale.money(cartTotal) }}</strong>
            </p>
            <p v-else class="hint">{{ locale.t("reserve.preorderHint") }}</p>

            <!-- menu picker: tap a dish to add it to the pre-order -->
            <div class="menu-picker">
              <button v-for="item in menuItems" :key="item.id" type="button" class="menu-chip" @click="addToList(item)">
                {{ item.name }} · {{ locale.money(item.price) }}
              </button>
            </div>
          </div>

          <form class="guest-form" @submit.prevent="openConfirm">
            <p class="when">{{ locale.t("reserve.confirmWhen") }}: {{ fmtWhen(selected.date, selected.time) }}</p>

            <label class="field">
              <span>{{ locale.t("reserve.partyLabel") }}</span>
              <input type="number" min="1" max="20" v-model.number="partySize" required :aria-label="locale.t('reserve.partyLabel')" />
            </label>
            <label class="field">
              <span>{{ locale.t("reserve.guestNameLabel") }}</span>
              <input type="text" v-model="guestName" :placeholder="locale.t('reserve.guestNamePlaceholder')" required :aria-label="locale.t('reserve.guestNameLabel')" />
            </label>
            <label class="field">
              <span>{{ locale.t("reserve.phoneLabel") }}</span>
              <input type="tel" v-model="phone" :placeholder="locale.t('reserve.phonePlaceholder')" required :aria-label="locale.t('reserve.phoneLabel')" />
            </label>
            <label class="field">
              <span>{{ locale.t("reserve.emailLabel") }}</span>
              <input type="email" v-model="email" :placeholder="locale.t('reserve.emailPlaceholder')" :aria-label="locale.t('reserve.emailLabel')" />
            </label>
            <label class="field">
              <span>{{ locale.t("reserve.notesLabel") }}</span>
              <textarea v-model="notes" :placeholder="locale.t('reserve.notesPlaceholder')" rows="2" />
            </label>

            <button type="submit" class="btn-primary" :disabled="submitting">
              {{ submitting ? locale.t("reserve.submitting") : locale.t("reserve.submit") }}
            </button>
          </form>
        </div>
        <p v-else class="hint">{{ locale.t("reserve.pickTimeFirst") }}</p>
      </section>
    </main>

    <!-- confirm dialog -->
    <dialog v-if="showConfirm" class="confirm-dialog" @close="showConfirm = false"
      @click="(e) => { if (e.target === e.currentTarget) showConfirm = false; }">
      <form method="dialog" class="dialog-body" @click.stop @submit.prevent="confirm">
        <h2>{{ locale.t("reserve.confirmTitle") }}</h2>
        <dl>
          <dt>{{ locale.t("reserve.confirmWhen") }}</dt>
          <dd>{{ fmtWhen(selected!.date, selected!.time) }}</dd>
          <dt>{{ locale.t("reserve.confirmParty") }}</dt>
          <dd>{{ partySize }} {{ locale.t("reserve.partyUnit") }}</dd>
        </dl>
        <div class="dialog-actions">
          <button type="button" class="btn" @click="showConfirm = false">{{ locale.t("reserve.confirmCancel") }}</button>
          <button type="submit" class="btn-primary" :disabled="submitting">
            {{ submitting ? locale.t("reserve.submitting") : locale.t("reserve.confirmConfirm") }}
          </button>
        </div>
      </form>
    </dialog>
  </div>
</template>

<style scoped>
.reserve-page { min-height: 100vh; background: var(--color-bg, #faf9f7); display: flex; flex-direction: column; }
.reserve-header {
  display: flex; justify-content: space-between; align-items: center;
  padding: var(--space-3, 0.75rem) var(--space-4, 1rem);
  background: var(--color-surface, #fff); border-bottom: 1px solid var(--color-border, #e5e5e5);
}
.logo { font-size: var(--text-xl, 1.25rem); font-weight: 900; letter-spacing: 2px; color: var(--color-text, #1a1a1a); text-decoration: none; }
.reserve-content { flex: 1; padding: var(--space-4, 1rem); max-width: 720px; margin: 0 auto; width: 100%; }
.picker h1 { font-size: 1.5rem; font-weight: 700; margin: 0; }
.subtitle { color: var(--color-text-muted, #6b6b6b); margin: 0.25rem 0 1.5rem; }
.guest-form { margin-top: 1.5rem; display: flex; flex-direction: column; gap: var(--space-3, 0.75rem); }
.when { font-weight: 600; font-size: var(--text-lg, 1.125rem); }
.field { display: flex; flex-direction: column; gap: 0.25rem; }
.field span { font-size: var(--text-sm, 0.875rem); font-weight: 500; color: var(--color-text, #1a1a1a); }
.field input, .field textarea {
  padding: var(--space-3, 0.75rem); border: 1px solid var(--color-border, #e5e5e5);
  border-radius: var(--radius-md, 8px); font-size: var(--text-body, 1rem); font-family: inherit;
}
.field input:focus, .field textarea:focus { outline: none; border-color: var(--color-accent, #c45a3b); }
.hint { margin-top: 1.5rem; color: var(--color-text-muted, #6b6b6b); text-align: center; }
.btn-primary {
  padding: var(--space-3, 0.75rem); background: var(--color-accent, #c45a3b); color: #fff;
  border: none; border-radius: var(--radius-md, 8px); font-size: var(--text-body, 1rem); font-weight: 600; cursor: pointer;
}
.btn-primary:disabled { opacity: 0.6; cursor: not-allowed; }
.result { text-align: center; padding: var(--space-6, 3rem) var(--space-4, 1rem); }
.result h2 { font-size: 1.5rem; margin: 0 0 var(--space-2, 0.5rem); }
.result p { color: var(--color-text-muted, #6b6b6b); margin-bottom: var(--space-4, 1rem); }
.result.success h2 { color: var(--color-accent, #2a9d4a); }
.confirm-dialog { border: none; border-radius: var(--radius-lg, 12px); padding: 0; max-width: 420px; width: 90%; }
.confirm-dialog::backdrop { background: rgba(0, 0, 0, 0.5); }
.dialog-body { padding: var(--space-5, 1.5rem); }
.dialog-body h2 { margin: 0 0 var(--space-3, 0.75rem); }
dl { margin: 0 0 var(--space-4, 1rem); display: grid; grid-template-columns: auto 1fr; gap: 0.25rem 1rem; }
dt { color: var(--color-text-muted, #6b6b6b); font-size: var(--text-sm, 0.875rem); }
dd { margin: 0; font-weight: 600; }
.dialog-actions { display: flex; gap: var(--space-2, 0.5rem); }
.btn { flex: 1; padding: var(--space-3, 0.75rem); background: rgba(0,0,0,0.06); border: none; border-radius: var(--radius-md, 8px); font-size: var(--text-body, 1rem); font-weight: 600; cursor: pointer; }
.btn-primary { flex: 1; }
.preorder { margin-top: 1.5rem; padding-top: 1.5rem; border-top: 1px solid var(--color-border, #e5e5e5); }
.preorder-title { font-size: 1.125rem; font-weight: 700; margin: 0 0 0.75rem; }
.cart { list-style: none; margin: 0 0 0.5rem; padding: 0; display: flex; flex-direction: column; gap: 0.25rem; }
.cart-line { display: flex; align-items: center; gap: 0.5rem; padding: 0.4rem 0.5rem; background: var(--color-surface, #fff); border: 1px solid var(--color-border, #e5e5e5); border-radius: var(--radius-md, 8px); }
.cart-name { flex: 1; font-weight: 500; }
.cart-price { font-variant-numeric: tabular-nums; }
.cart-remove { background: none; border: none; color: var(--color-text-muted, #6b6b6b); cursor: pointer; font-size: 0.875rem; padding: 0.25rem; }
.cart-total { text-align: right; font-size: var(--text-body, 1rem); margin: 0.5rem 0 1rem; }
.menu-picker { display: flex; flex-wrap: wrap; gap: 0.4rem; margin-bottom: 1rem; }
.menu-chip {
  padding: 0.4rem 0.7rem; background: var(--color-surface, #fff); border: 1px solid var(--color-border, #e5e5e5);
  border-radius: 999px; font-size: var(--text-sm, 0.875rem); cursor: pointer;
}
.menu-chip:hover { border-color: var(--color-accent, #c45a3b); }
.pay-form { display: flex; flex-direction: column; gap: var(--space-3, 0.75rem); margin: 1rem 0; }
.element-stub { min-height: 40px; border: 1px solid var(--color-border, #e5e5e5); border-radius: var(--radius-md, 8px); background: var(--color-surface, #fff); }
.pay-status { text-align: center; color: var(--color-text-muted, #666); padding: var(--space-3, 0.75rem); }
.tender-choice { display: flex; gap: var(--space-3, 0.75rem); margin: 1rem 0; }
.tender-btn { flex: 1; padding: var(--space-4, 1rem); background: var(--color-surface, #fff); border: 1px solid var(--color-border, #e5e5e5); border-radius: var(--radius-md, 8px); font-size: var(--text-body, 1rem); font-weight: 600; cursor: pointer; }
.tender-btn:hover { border-color: var(--color-accent, #c45a3b); }
.qerko .qr-code { text-align: center; font-size: 2rem; font-weight: 800; letter-spacing: 0.15em; margin: var(--space-3, 0.75rem) 0; font-variant-numeric: tabular-nums; }
.pay-error { margin: 0; color: var(--color-unavailable, #dc2626); font-size: var(--text-sm, 0.875rem); text-align: center; }
.btn-link { background: none; border: none; color: var(--color-text-muted, #6b6b6b); cursor: pointer; text-decoration: underline; font-size: var(--text-sm, 0.875rem); margin-top: 0.5rem; }
</style>
