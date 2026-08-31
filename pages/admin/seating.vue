<script setup lang="ts">
// ============================================================================
// Admin seating — visual floor plans + table & QR management. Faithful port of
// the reference admin/seating/+page.svelte: floors shown as literal seating
// charts (tables laid out by posX/posY, color-coded by status), each table's
// active QR code with rotate/deactivate, plus seed + bulk-generate actions.
// ============================================================================
import { useAuth } from "~/composables/useAuth.ts";
import { useLocale } from "~/composables/useLocale.ts";
import FloorPlanView from "~/components/FloorPlanView.vue";

definePageMeta({ layout: "admin" });
const auth = useAuth();
const locale = useLocale();
const router = useRouter();

onMounted(async () => {
  await auth.fetchMe();
  if (!auth.isAuthenticated.value) router.push("/admin/login");
});

interface QrInfo { id: string; token: string; url: string | null; createdAt: number; rotatedAt: number | null }
interface Table {
  id: string; floorId: string | null; label: string; seats: number; status: string;
  posX: number | null; posY: number | null; sortOrder: number; qr: QrInfo | null;
}
interface Floor { id: string; name: string; level: string | null; sortOrder: number; tables: Table[] }

const { data: floors, refresh } = await useFetch<Floor[]>("/api/admin/seating");

const totalTables = computed(() => (floors.value ?? []).reduce((s, f) => s + f.tables.length, 0));
const totalCodes = computed(() => (floors.value ?? []).reduce((s, f) => s + f.tables.filter((t) => t.qr).length, 0));

const seeding = ref(false);
async function seed() {
  seeding.value = true;
  try {
    await $fetch("/api/admin/seating/seed", { method: "POST" });
    await refresh();
  } finally { seeding.value = false; }
}

const generating = ref(false);
async function bulkGenerate() {
  generating.value = true;
  try {
    await $fetch("/api/admin/qr", { method: "POST", body: { bulk: true } });
    await refresh();
  } finally { generating.value = false; }
}

// QR SVG generation (client-only) for the printable codes.
import QRCode from "qrcode";
const qrSvgs = ref<Record<string, string>>({});
async function genQr(token: string) {
  if (qrSvgs.value[token]) return;
  const url = `${location.origin}/t/${token}`;
  qrSvgs.value[token] = await QRCode.toString(url, { type: "svg", margin: 1, width: 120 });
  qrSvgs.value = { ...qrSvgs.value };
}
watchEffect(() => {
  for (const f of floors.value ?? []) for (const t of f.tables) if (t.qr && !qrSvgs.value[t.qr.token]) genQr(t.qr.token);
});

async function rotate(t: Table) {
  if (!t.qr) return;
  await $fetch(`/api/admin/qr/${t.id}`, { method: "PATCH" });
  await refresh();
}
async function deactivate(t: Table) {
  if (!t.qr) return;
  await $fetch(`/api/admin/qr/${t.id}/deactivate`, { method: "PATCH" });
  await refresh();
}
async function generateOne(t: Table) {
  await $fetch("/api/admin/qr", { method: "POST", body: { tableId: t.id } });
  await refresh();
}

// floor plan selection → scroll that table's card into view.
function onSelect(t: Table) {
  document.getElementById(`table-card-${t.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
}

const now = Date.now();
function fmtTime(ts: number): string {
  return new Date(ts).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}
</script>

<template>
  <div class="seating">
    <header class="head">
      <div>
        <h1>{{ locale.t("admin.seating") }}</h1>
        <p class="muted">{{ totalTables }} {{ locale.t("admin.seatingTables") }} · {{ totalCodes }} {{ locale.t("admin.seatingActiveCodes") }}</p>
      </div>
      <div class="actions">
        <button v-if="totalTables === 0" class="btn" :disabled="seeding" @click="seed">{{ seeding ? "…" : locale.t("admin.seatingSeed") }}</button>
        <button class="btn" :disabled="generating" @click="bulkGenerate">{{ generating ? "…" : locale.t("admin.seatingGenMissing") }}</button>
        <button class="btn btn-ghost" @click="window.print()">{{ locale.t("admin.seatingPrint") }}</button>
      </div>
    </header>

    <section v-for="floor in (floors ?? [])" :key="floor.id" class="floor">
      <h2 class="floor-name">{{ floor.name }} <span v-if="floor.level" class="muted">· {{ floor.level }}</span></h2>

      <!-- visual seating chart -->
      <div class="plan-wrap">
        <FloorPlanView :tables="floor.tables.map((t) => ({ id: t.id, label: t.label, seats: t.seats, status: t.status, posX: t.posX, posY: t.posY }))" :cell="88" :gap="10" @select="onSelect" />
      </div>

      <!-- table cards with QR -->
      <div class="grid">
        <article v-for="t in floor.tables" :key="t.id" :id="`table-card-${t.id}`" class="card">
          <div class="card-top">
            <span class="label">{{ t.label }}</span>
            <span class="badge" :style="{ background: t.status === 'free' ? 'rgba(22,163,74,0.12)' : t.status === 'occupied' ? 'rgba(220,38,38,0.12)' : 'rgba(234,179,8,0.12)', color: t.status === 'free' ? '#16a34a' : t.status === 'occupied' ? '#dc2626' : '#ca8a04' }">{{ t.status }}</span>
          </div>
          <p class="muted small">{{ locale.t("admin.seatingCapacity") }} {{ t.seats }}</p>

          <div class="qr">
            <template v-if="t.qr && qrSvgs[t.qr.token]">
              <span class="qr-svg" v-html="qrSvgs[t.qr.token]" />
            </template>
            <div v-else class="qr-empty muted small">{{ locale.t("admin.seatingNoQr") }}</div>
          </div>

          <template v-if="t.qr">
            <p class="muted small">{{ locale.t("admin.seatingAdded") }} {{ fmtTime(t.qr.createdAt) }}</p>
            <div class="row">
              <button class="btn btn-sm" @click="rotate(t)">{{ locale.t("admin.seatingRotate") }}</button>
              <button class="btn btn-sm btn-danger" @click="deactivate(t)">{{ locale.t("admin.seatingDeactivate") }}</button>
            </div>
          </template>
          <button v-else class="btn btn-sm" @click="generateOne(t)">{{ locale.t("admin.seatingGenerateQr") }}</button>
        </article>
      </div>
    </section>

    <div v-if="!floors || floors.length === 0" class="empty">
      <div class="text-3xl mb-2">🏠</div>
      <p class="text-sm muted">{{ locale.t("admin.seatingNoFloors") }}</p>
    </div>
  </div>
</template>

<style scoped>
.seating { padding: 1.5rem; max-width: 80rem; margin: 0 auto; }
.head { display: flex; flex-wrap: wrap; gap: 1rem; align-items: flex-end; justify-content: space-between; margin-bottom: 2rem; }
h1 { font-size: 1.5rem; margin: 0; }
.muted { color: #6b6b6b; }
.small { font-size: 0.875rem; }
.actions { display: flex; flex-wrap: wrap; gap: 0.5rem; }
.btn { padding: 0.5rem 0.85rem; border: 1px solid #e5e5e5; border-radius: 0.5rem; background: #1a1a1a; color: #fff; font-size: 0.875rem; font-weight: 500; cursor: pointer; }
.btn:disabled { opacity: 0.5; cursor: not-allowed; }
.btn-ghost { background: #fff; color: #1a1a1a; }
.btn-sm { padding: 0.35rem 0.6rem; font-size: 0.75rem; }
.btn-danger { background: #fff; color: #dc2626; border-color: #fca5a5; }
.floor { margin-bottom: 2.5rem; }
.floor-name { font-size: 1.25rem; margin: 0 0 1rem; }
.plan-wrap { overflow-x: auto; padding-bottom: 0.5rem; margin-bottom: 1rem; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 1rem; }
.card { border: 1px solid #e5e5e5; border-radius: 0.75rem; padding: 1rem; display: flex; flex-direction: column; gap: 0.5rem; }
.card-top { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; }
.label { font-size: 1.25rem; font-weight: 700; }
.badge { font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.05em; padding: 0.15rem 0.5rem; border-radius: 999px; font-weight: 600; }
.qr { display: grid; place-items: center; padding: 0.5rem 0; }
.qr-svg :global(svg) { width: 100%; max-width: 120px; height: auto; }
.qr-empty { height: 100px; display: grid; place-items: center; border: 1px dashed #e5e5e5; border-radius: 0.5rem; width: 100%; }
.row { display: flex; gap: 0.5rem; flex-wrap: wrap; }
.empty { text-align: center; padding: 3rem; border: 1px solid #e5e5e5; border-radius: 0.75rem; }

@media print {
  .actions, .btn, .plan-wrap { display: none !important; }
  .card { break-inside: avoid; }
}
</style>
