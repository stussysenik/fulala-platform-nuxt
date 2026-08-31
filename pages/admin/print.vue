<script setup lang="ts">
// ============================================================================
// Admin print — print-ready menu layout. Faithful port of the reference
// /admin/print: fetches the full menu and renders PrintableMenu, with a
// toolbar Print button (window.print) that triggers the browser print dialog.
// Scoped to the admin shell; @media print strips the chrome.
// ============================================================================
import { useAuth } from "~/composables/useAuth.ts";
import { useLocale } from "~/composables/useLocale.ts";
import PrintableMenu from "~/components/PrintableMenu.vue";
import type { Category, MenuItem } from "~/utils/types.ts";

definePageMeta({ layout: "admin" });

const auth = useAuth();
const locale = useLocale();
const router = useRouter();

onMounted(async () => {
  await auth.fetchMe();
  if (!auth.isAuthenticated.value) router.push("/admin/login");
});

const { data: groups } = await useFetch<{ category: Category; items: MenuItem[] }[]>("/api/menu");

function doPrint() { window.print(); }
</script>

<template>
  <div class="print-page p-4 flex flex-col gap-4" style="max-width: 1100px;">
    <header class="flex items-baseline justify-between gap-3 no-print">
      <div>
        <h1 class="text-xl font-bold m-0" style="color: #2C2C2C;">{{ locale.t("admin.printTitle") }}</h1>
        <p class="m-0 text-sm" style="color: #6B6B6B;">{{ locale.t("admin.printSubtitle") }}</p>
      </div>
      <button
        type="button"
        class="px-4 py-2 rounded-lg border text-sm font-semibold cursor-pointer transition-colors"
        style="border-color: #E8E8E4; background: var(--color-fulala-red); color: #fff;"
        @click="doPrint"
      >
        {{ locale.t("admin.printBtn") }}
      </button>
    </header>

    <div class="paper">
      <PrintableMenu v-if="groups?.length" :groups="groups" />
      <p v-else class="muted">{{ locale.t("menu.empty") }}</p>
    </div>
  </div>
</template>

<style scoped>
.no-print { }
.paper { background: #fff; border: 1px solid #E8E8E4; border-radius: 0.5rem; padding: 1.5rem; }
.muted { color: #6B6B6B; }

@media print {
  .no-print { display: none !important; }
  .paper { border: none; padding: 0; }
  .print-page { padding: 0; max-width: none; }
}
</style>
