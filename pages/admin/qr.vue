<script setup lang="ts">
// ============================================================================
// Admin QR codes — provision, rotate, and PRINT scannable QR codes per table.
// Guests scan → /t/:token → order flow. Each code is a real QR image that can
// be downloaded or printed for table placement.
// ============================================================================
import { useAuth } from "~/composables/useAuth.ts";
import { useLocale } from "~/composables/useLocale.ts";

definePageMeta({ layout: "admin" });

const auth = useAuth();
const locale = useLocale();
const router = useRouter();

onMounted(async () => {
  await auth.fetchMe();
  if (!auth.isAuthenticated.value) router.push("/admin/login");
});

interface TableQr { id: string; label: string; seats: number; token: string | null }

const { data: tables, refresh } = await useFetch<TableQr[]>("/api/qr/tables");
const qrImages = ref<Record<string, string>>({});
const busyId = ref<string | null>(null);

// Generate QR image for a table (after provisioning or on demand).
// Passes label + seats so the QR URL encodes them for offline-first resolution.
async function generateImage(tableId: string, token: string, label?: string, seats?: number) {
  try {
    const query: Record<string, string> = { token };
    if (label) query.label = label;
    if (seats) query.s = String(seats);
    const res = await $fetch<{ dataUrl: string }>("/api/admin/qr/image", { query });
    qrImages.value[tableId] = res.dataUrl;
  } catch { /* ignore */ }
}

// Load QR images for all tables that have tokens
async function loadAllImages() {
  for (const t of tables.value ?? []) {
    if (t.token) await generateImage(t.id, t.token, t.label, t.seats);
  }
}

onMounted(loadAllImages);

async function provision(tableId: string) {
  busyId.value = tableId;
  try {
    const table = tables.value?.find((t) => t.id === tableId);
    const res = await $fetch<{ qr: { token: string } }>("/api/admin/qr", { method: "POST", body: { tableId } });
    await refresh();
    await generateImage(tableId, res.qr.token, table?.label, table?.seats);
  } finally {
    busyId.value = null;
  }
}

async function rotateTable(tableId: string) {
  busyId.value = tableId;
  try {
    const table = tables.value?.find((t) => t.id === tableId);
    const res = await $fetch<{ qr: { token: string } }>(`/api/admin/qr/${tableId}`, { method: "PATCH" });
    await refresh();
    await generateImage(tableId, res.qr.token, table?.label, table?.seats);
  } finally {
    busyId.value = null;
  }
}

async function deactivate(tableId: string) {
  busyId.value = tableId;
  try {
    await $fetch(`/api/admin/qr/${tableId}/deactivate`, { method: "PATCH" });
    delete qrImages.value[tableId];
    await refresh();
  } finally {
    busyId.value = null;
  }
}

function downloadQr(tableId: string, label: string) {
  const img = qrImages.value[tableId];
  if (!img) return;
  const a = document.createElement("a");
  a.href = img;
  a.download = `fulala-table-${label}-qr.png`;
  a.click();
}

// Print all QR codes on a sheet
const printSheet = ref(false);
const sheetLoading = ref(false);
const sheetCodes = ref<{ label: string; seats: number; dataUrl: string }[]>([]);

async function openPrintSheet() {
  sheetLoading.value = true;
  try {
    const res = await $fetch<{ codes: { label: string; seats: number; dataUrl: string }[] }>("/api/admin/qr/all-images");
    sheetCodes.value = res.codes;
    printSheet.value = true;
    await nextTick();
    setTimeout(() => window.print(), 300);
  } finally {
    sheetLoading.value = false;
  }
}

function orderUrl(token: string, label?: string, seats?: number): string {
  const base = typeof window !== "undefined" ? window.location.origin : "";
  const params = new URLSearchParams();
  if (label) params.set("t", label);
  if (seats) params.set("s", String(seats));
  const qs = params.toString();
  return `${base}/t/${token}${qs ? `?${qs}` : ""}`;
}
</script>

<template>
  <div class="p-6">
    <div class="flex items-center justify-between mb-6">
      <div>
        <h2 class="text-lg font-semibold m-0" style="color: #2C2C2C;">{{ locale.t("admin.qrCodes") }}</h2>
        <p class="text-sm mt-1 m-0" style="color: #6B6B6B;">Provision scannable QR codes for each table. Guests scan to open the ordering menu on their phone.</p>
      </div>
      <button
        class="px-4 py-2 rounded-lg border-none cursor-pointer text-sm font-semibold flex items-center gap-2"
        style="background: #2C2C2C; color: #fff;"
        :disabled="sheetLoading"
        @click="openPrintSheet"
      >
        <span>🖨️</span>
        {{ sheetLoading ? "Generating…" : "Print all codes" }}
      </button>
    </div>

    <!-- Table QR grid -->
    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      <div
        v-for="t in tables"
        :key="t.id"
        class="rounded-xl p-5 flex flex-col items-center"
        style="background: #fff; border: 1px solid #E8E8E4;"
      >
        <!-- Table info -->
        <div class="flex items-center gap-3 mb-4 w-full">
          <div class="w-10 h-10 rounded-full flex items-center justify-center text-lg font-bold" style="background: color-mix(in srgb, var(--color-fulala-red) 10%, transparent); color: var(--color-fulala-red);">
            {{ t.label }}
          </div>
          <div>
            <div class="font-semibold" style="color: #2C2C2C;">Table {{ t.label }}</div>
            <div class="text-xs" style="color: #6B6B6B;">{{ t.seats }} seats</div>
          </div>
        </div>

        <!-- QR Code image -->
        <div v-if="t.token && qrImages[t.id]" class="mb-4 p-3 rounded-lg" style="background: #FAFAF8;">
          <img :src="qrImages[t.id]" :alt="`QR for table ${t.label}`" class="w-48 h-48 block" />
        </div>
        <div v-else-if="t.token" class="w-48 h-48 rounded-lg flex items-center justify-center mb-4" style="background: #FAFAF8;">
          <div class="animate-spin w-8 h-8 border-2 border-gray-300 border-t-gray-600 rounded-full" />
        </div>
        <div v-else class="w-48 h-48 rounded-lg flex flex-col items-center justify-center gap-2 mb-4" style="background: #FAFAF8; color: #9ca3af;">
          <span class="text-3xl">📱</span>
          <span class="text-xs">No code yet</span>
        </div>

        <!-- URL preview -->
        <div v-if="t.token" class="mb-4 px-3 py-1.5 rounded text-xs w-full text-center truncate" style="background: #FAFAF8; color: #6B6B6B;">
          {{ orderUrl(t.token, t.label, t.seats) }}
        </div>

        <!-- Actions -->
        <div class="flex gap-2 w-full">
          <button
            v-if="!t.token"
            class="flex-1 py-2.5 rounded-lg border-none cursor-pointer text-sm font-medium"
            style="background: var(--color-fulala-red); color: #fff;"
            :disabled="busyId === t.id"
            @click="provision(t.id)"
          >
            {{ busyId === t.id ? "…" : "Generate code" }}
          </button>
          <template v-else>
            <button
              class="flex-1 py-2.5 rounded-lg border-none cursor-pointer text-sm font-medium"
              style="background: #2C2C2C; color: #fff;"
              :disabled="busyId === t.id"
              @click="downloadQr(t.id, t.label)"
            >
              ↓ PNG
            </button>
            <button
              class="py-2.5 px-3 rounded-lg border-none cursor-pointer text-sm font-medium"
              style="background: #FAFAF8; color: #525252;"
              :disabled="busyId === t.id"
              @click="rotateTable(t.id)"
              title="Rotate (invalidate old code)"
            >
              🔄
            </button>
            <button
              class="py-2.5 px-3 rounded-lg border-none cursor-pointer text-sm font-medium"
              style="background: rgba(220,38,38,0.1); color: #dc2626;"
              :disabled="busyId === t.id"
              @click="deactivate(t.id)"
              title="Deactivate"
            >
              ✕
            </button>
          </template>
        </div>
      </div>
    </div>

    <!-- Print sheet (hidden, shown for print) -->
    <div v-if="printSheet" class="print-sheet">
      <div class="print-header">
        <h1>FULALA — Table QR Codes</h1>
        <p>Scan to order from your phone</p>
      </div>
      <div class="print-grid">
        <div v-for="c in sheetCodes" :key="c.label" class="print-card">
          <img :src="c.dataUrl" :alt="`Table ${c.label}`" class="print-qr" />
          <div class="print-label">Table {{ c.label }}</div>
          <div class="print-seats">{{ c.seats }} seats</div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
@media print {
  .p-6 > *:not(.print-sheet) { display: none !important; }
  .print-sheet { display: block !important; position: fixed; inset: 0; padding: 1cm; }
}

.print-sheet { display: none; }
.print-header { text-align: center; margin-bottom: 1.5rem; }
.print-header h1 { font-size: 1.5rem; margin: 0; }
.print-header p { color: #6B6B6B; margin: 0.25rem 0 0; }

.print-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 1.5rem;
}
.print-card {
  border: 1px solid #E8E8E4;
  border-radius: 12px;
  padding: 1rem;
  text-align: center;
  page-break-inside: avoid;
}
.print-qr { width: 180px; height: 180px; }
.print-label { font-weight: 700; font-size: 1.1rem; margin-top: 0.5rem; }
.print-seats { color: #6B6B6B; font-size: 0.85rem; }
</style>
