<script setup lang="ts">
// ============================================================================
// Admin menu editor — manage items, prices, availability. Faithful port of the
// reference /admin/menu. Wires to /api/customizer/* + /api/menu.
// ============================================================================
import { useAuth } from "~/composables/useAuth.ts";
import { useLocale } from "~/composables/useLocale.ts";
import type { Category, MenuItem } from "~/utils/types.ts";

definePageMeta({ layout: "admin" });

const auth = useAuth();
const locale = useLocale();
const router = useRouter();

onMounted(async () => {
  await auth.fetchMe();
  if (!auth.isAuthenticated.value) router.push("/admin/login");
});

const { data: groups, refresh } = await useFetch<{ category: Category; items: MenuItem[] }[]>("/api/menu");

const selectedItem = ref<MenuItem | null>(null);
const editPrice = ref(0);
const editName = ref("");
const saved = ref(false);

function openEdit(item: MenuItem) {
  selectedItem.value = item;
  editPrice.value = item.price;
  editName.value = item.name;
}

async function saveItem() {
  if (!selectedItem.value) return;
  await $fetch(`/api/customizer/${selectedItem.value.id}`, {
    method: "PATCH",
    body: { name: editName.value, price: editPrice.value },
  });
  saved.value = true;
  setTimeout(() => (saved.value = false), 1200);
  await refresh();
  selectedItem.value = null;
}

async function toggleAvailable(item: MenuItem) {
  await $fetch(`/api/customizer/${item.id}/toggle`, { method: "PATCH" });
  await refresh();
}
</script>

<template>
  <div class="p-6">
    <!-- Preview bar -->
    <div class="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 rounded-xl" style="background: #fff; border: 1px solid #E8E8E4;">
      <div>
        <p class="text-sm font-medium mb-0.5" style="color: #2C2C2C;">{{ locale.t("admin.menuEditNote") }}</p>
      </div>
      <div class="flex gap-2">
        <a
          href="/menu"
          target="_blank"
          class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium no-underline transition-colors"
          style="background: #FAFAF8; border: 1px solid #E8E8E4; color: #525252;"
        >
          👁️ {{ locale.t("admin.previewAsDisplay") }}
        </a>
        <a
          href="/order"
          target="_blank"
          class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium no-underline transition-colors"
          style="background: #2C2C2C; color: #fff;"
        >
          🛒 {{ locale.t("admin.previewAsOrder") }}
        </a>
      </div>
    </div>

    <div class="space-y-6">
      <div v-for="group in groups" :key="group.category.id">
        <h2 class="category-name">{{ group.category.displayName }}</h2>
        <div class="items-list">
          <div
            v-for="item in group.items"
            :key="item.id"
            class="item-row"
            :class="{ unavailable: !item.isAvailable }"
          >
            <div class="item-info">
              <div class="item-name">
                {{ item.name }}
                <span v-if="item.nameChinese" class="chinese">{{ item.nameChinese }}</span>
              </div>
              <div class="item-meta">
                <span v-if="item.quantity">{{ item.quantity }}</span>
                <span>{{ locale.money(item.price) }}</span>
                <span v-if="item.isFeatured" class="badge">★</span>
              </div>
            </div>
            <div class="item-actions">
              <button class="btn-sm" @click="toggleAvailable(item)">
                {{ item.isAvailable ? "Disable" : "Enable" }}
              </button>
              <button class="btn-sm" @click="openEdit(item)">Edit</button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Edit modal -->
    <div v-if="selectedItem" class="fixed inset-0 z-[60] flex items-center justify-center p-4" style="background: rgba(0,0,0,0.5);" @click="selectedItem = null">
      <div class="w-full max-w-sm rounded-2xl p-5" style="background: #fff; border: 1px solid #E8E8E4;" @click.stop>
        <h3 class="text-lg font-bold mb-4" style="color: #2C2C2C;">Edit item</h3>
        <label class="text-xs block mb-1" style="color: #6B6B6B;">Name</label>
        <input v-model="editName" class="w-full px-3 py-2 rounded-lg border text-sm mb-3" style="border-color: #E8E8E4; color: #2C2C2C;" />
        <label class="text-xs block mb-1" style="color: #6B6B6B;">Price (CZK)</label>
        <input v-model.number="editPrice" type="number" class="w-full px-3 py-2 rounded-lg border text-sm mb-4" style="border-color: #E8E8E4; color: #2C2C2C;" />
        <div class="flex gap-2">
          <button class="flex-1 py-2 rounded-lg border-none cursor-pointer font-semibold" style="background: #2C2C2C; color: #fff;" @click="saveItem">
            {{ saved ? "✓ Saved" : locale.t("common.save") }}
          </button>
          <button class="flex-1 py-2 rounded-lg border cursor-pointer" style="border-color: #E8E8E4; background: transparent; color: #6B6B6B;" @click="selectedItem = null">
            {{ locale.t("common.cancel") }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.category-name {
  font-size: 1.125rem;
  font-weight: 600;
  color: #2C2C2C;
  padding-bottom: 0.5rem;
  border-bottom: 2px solid var(--color-fulala-red);
  margin-bottom: 0.75rem;
}
.items-list { display: flex; flex-direction: column; gap: 0.5rem; }
.item-row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.75rem;
  background: #fff;
  border: 1px solid #E8E8E4;
  border-radius: 0.5rem;
}
.item-row.unavailable { opacity: 0.5; }
.item-info { flex: 1; min-width: 0; }
.item-name { font-size: 0.875rem; font-weight: 600; color: #2C2C2C; }
.item-name .chinese { font-weight: 400; color: #6B6B6B; margin-left: 0.375rem; }
.item-meta { display: flex; gap: 0.5rem; font-size: 0.75rem; color: #6B6B6B; margin-top: 0.125rem; }
.badge { padding: 1px 6px; background: rgba(232, 54, 54, 0.1); color: var(--color-fulala-red); border-radius: 8px; font-weight: 600; font-size: 0.6875rem; }
.item-actions { display: flex; gap: 0.375rem; flex-shrink: 0; }
.btn-sm { padding: 0.25rem 0.625rem; border: 1px solid #E8E8E4; border-radius: 0.25rem; background: #fff; font-size: 0.75rem; cursor: pointer; color: #2C2C2C; }
.btn-sm:hover { background: #FAFAF8; }
</style>
