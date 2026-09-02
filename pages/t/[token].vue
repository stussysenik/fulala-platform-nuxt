<script setup lang="ts">
// QR table landing — guest scans a table code and lands here. Resolves the
// token to a table, binds the session, then redirects to the menu.
// No intermediate step — scanning anywhere goes straight to ordering.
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

function readTableFromUrl() {
  const t = route.query.t as string | undefined;
  const s = route.query.s as string | undefined;
  if (t) {
    tableLabel.value = `${t}${s ? ` · ${s} seats` : ""}`;
    return true;
  }
  return false;
}

const router = useRouter();

async function resolve() {
  const hasUrlInfo = readTableFromUrl();

  try {
    const res = await $fetch<{ table: { id: string; label: string; seats: number; status: string }; session: { token: string }; isNew: boolean }>(
      "/api/qr/scan",
      { method: "POST", body: { token } },
    );
    tableLabel.value = res.table?.label ? `${res.table.label}${res.table.seats ? ` · ${res.table.seats} seats` : ""}` : tableLabel.value;
    if (res.session?.token) tableSession.setSession(res.session.token, tableLabel.value);
    router.push("/order");
    return;
  } catch (e) {
    if (hasUrlInfo) {
      router.push("/order");
      return;
    }
    const msg = (e as { statusMessage?: string; data?: { statusMessage?: string } }).statusMessage
      ?? (e as { data?: { statusMessage?: string } })?.data?.statusMessage
      ?? "";
    invalidCode.value = msg.toLowerCase().includes("inactive") ? "inactive" : "invalid";
    state.value = "invalid";
  }
}

onMounted(resolve);
</script>

<template>
  <main class="min-h-dvh grid place-items-center px-6">
    <!-- Loading -->
    <div v-if="state === 'loading'" class="scan-card" aria-busy="true">
      <div class="scan-spinner" />
      <p class="scan-text">{{ locale.t("table.loading") }}</p>
      <p class="scan-sub">Opening your table…</p>
    </div>

    <!-- Invalid -->
    <div v-else-if="state === 'invalid'" class="scan-card">
      <div class="scan-icon scan-icon-bad">✕</div>
      <h1 class="scan-title">
        {{ invalidCode === "inactive" ? locale.t("table.inactiveTitle") : locale.t("table.invalidTitle") }}
      </h1>
      <p class="scan-hint">
        {{ invalidCode === "inactive" ? locale.t("table.inactiveHint") : locale.t("table.invalidHint") }}
      </p>
    </div>
  </main>
</template>

<style scoped>
.scan-card {
  width: 100%;
  max-width: 320px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  padding: 3rem 2rem;
  text-align: center;
}
.scan-spinner {
  width: 2.5rem;
  height: 2.5rem;
  border: 3px solid var(--color-border);
  border-top-color: var(--color-accent);
  border-radius: 999px;
  animation: spin 0.8s linear infinite;
  margin-bottom: 0.5rem;
}
@keyframes spin { to { transform: rotate(360deg); } }
.scan-text {
  font-size: 1rem;
  font-weight: 600;
  color: var(--color-text);
  margin: 0;
}
.scan-sub {
  font-size: 0.8rem;
  color: var(--color-text-muted);
  margin: 0;
}
.scan-icon {
  width: 4rem;
  height: 4rem;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 2rem;
  color: #fff;
  margin-bottom: 0.5rem;
}
.scan-icon-bad {
  background: var(--color-accent);
}
.scan-title {
  font-size: 1.25rem;
  font-weight: 800;
  color: var(--color-text);
  margin: 0;
  letter-spacing: -0.01em;
}
.scan-hint {
  font-size: 0.85rem;
  color: var(--color-text-muted);
  margin: 0;
  line-height: 1.5;
}
@media (prefers-reduced-motion: reduce) {
  .scan-spinner { animation: none; }
}
</style>
