<script setup lang="ts">
// ============================================================================
// QR table landing — guest scans a table code and lands here. Resolves the
// token to a table, binds the session, then redirects straight to the menu.
// No intermediate "tap to order" step — scanning anywhere goes to the menu.
// Idempotent server-side, so a refresh never duplicates the session.
// ============================================================================
import { useLocale } from "~/composables/useLocale.ts";
import { useTableSession } from "~/composables/useTableSession.ts";

definePageMeta({ layout: "ordering" });
const locale = useLocale();
const route = useRoute();
const tableSession = useTableSession();
const token = route.params.token as string;

type ScanState = "loading" | "invalid" | "valid";
const state = ref<ScanState>("loading");
const tableLabel = ref("");
const invalidCode = ref("");

// Offline-first: table info is encoded directly in the QR URL query params
// (?t=label&s=seats), so the page renders instantly without any network call.
// The API call below is an online-only enhancement that opens a table session.
function readTableFromUrl() {
  const t = route.query.t as string | undefined;
  const s = route.query.s as string | undefined;
  if (t) {
    tableLabel.value = `${t}${s ? ` · ${s} seats` : ""}`;
    return true;
  }
  return false;
}

async function resolve() {
  // Table info is encoded directly in the QR URL query params (?t=label&s=seats),
  // so we can recognise the table offline without any network call.
  const hasUrlInfo = readTableFromUrl();

  // Try the API to open a real table session. On success we skip the
  // intermediate card entirely and go straight to the menu — scanning a
  // code anywhere should land the guest on the ordering surface.
  try {
    const res = await $fetch<{ table: { id: string; label: string; seats: number; status: string }; session: { token: string }; isNew: boolean }>(
      "/api/qr/scan",
      { method: "POST", body: { token } },
    );
    tableLabel.value = res.table?.label ? `${res.table.label}${res.table.seats ? ` · ${res.table.seats} seats` : ""}` : tableLabel.value;
    // Carry the session token to /order so the order binds to this table.
    if (res.session?.token) tableSession.setSession(res.session.token, tableLabel.value);
    // Go straight to the menu — no extra tap needed.
    router.push("/order");
    return;
  } catch (e) {
    // API failed. If we had URL info we still recognise the table — send
    // them to the menu so they can browse offline even without a session.
    if (hasUrlInfo) {
      router.push("/order");
      return;
    }
    // No table info at all — this code is genuinely invalid/inactive.
    const msg = (e as { statusMessage?: string; data?: { statusMessage?: string } }).statusMessage
      ?? (e as { data?: { statusMessage?: string } })?.data?.statusMessage
      ?? "";
    invalidCode.value = msg.toLowerCase().includes("inactive") ? "inactive" : "invalid";
    state.value = "invalid";
  }
}

onMounted(resolve);

const router = useRouter();
</script>

<template>
  <main class="min-h-dvh grid place-items-center px-6">
    <!-- Loading -->
    <div v-if="state === 'loading'" class="card text-center" aria-busy="true">
      <div class="spinner mx-auto mb-4" />
      <p class="muted">{{ locale.t("table.loading") }}</p>
    </div>

    <!-- Invalid -->
    <div v-else-if="state === 'invalid'" class="card text-center">
      <div class="mark mark-bad mx-auto mb-4">✕</div>
      <h1 class="text-xl font-bold m-0 mb-2" style="color: var(--color-text);">
        {{ invalidCode === "inactive" ? locale.t("table.inactiveTitle") : locale.t("table.invalidTitle") }}
      </h1>
      <p class="muted mb-2">{{ invalidCode === "inactive" ? locale.t("table.inactiveHint") : locale.t("table.invalidHint") }}</p>
    </div>

    <!-- Redirect note: valid scans auto-navigate to /order above,
         so this branch is never reached. Kept as a fallback. -->
    <div v-else class="card text-center" aria-busy="true">
      <div class="spinner mx-auto mb-4" />
      <p class="muted">{{ locale.t("table.loading") }}</p>
    </div>
  </main>
</template>

<style scoped>
.card {
  width: 100%;
  max-width: 24rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.75rem;
  padding: 3rem 1.5rem;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg, 0.75rem);
  background: var(--color-surface);
}
.mark {
  width: 3.5rem;
  height: 3.5rem;
  border-radius: 999px;
  display: grid;
  place-items: center;
  font-size: 1.75rem;
  color: #fff;
}
.mark-bad { background: var(--color-accent); }
.muted { color: var(--color-text-muted); }
.spinner {
  width: 2rem;
  height: 2rem;
  border: 3px solid var(--color-border);
  border-top-color: var(--color-text);
  border-radius: 999px;
  animation: spin 0.8s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .spinner { animation: none; } }
</style>
