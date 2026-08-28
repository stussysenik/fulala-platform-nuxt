<script setup lang="ts">
// Menu customizer — drag-and-drop menu builder.
import { useLocale } from "~/composables/useLocale.ts";
import type { Category, MenuItem } from "~/utils/types.ts";

const locale = useLocale();

const { data: groups, refresh } = await useFetch<{ category: Category; items: MenuItem[] }[]>("/api/menu");

const selectedItem = ref<MenuItem | null>(null);
const editPrice = ref(0);
const editName = ref("");
const dragId = ref<string | null>(null);
const saved = ref(false);

function openEdit(item: MenuItem) {
  selectedItem.value = item;
  editPrice.value = item.price;
  editName.value = item.name;
}

async function saveItem() {
  if (!selectedItem.value) return;
  await $fetch(`/api/customizer/${selectedItem.value.id}`, { method: "PATCH", body: { name: editName.value, price: editPrice.value } });
  saved.value = true;
  setTimeout(() => (saved.value = false), 1200);
  await refresh();
  selectedItem.value = null;
}

async function toggleAvailable(item: MenuItem) {
  await $fetch(`/api/customizer/${item.id}/toggle`, { method: "PATCH" });
  await refresh();
}

function onDragStart(id: string) {
  dragId.value = id;
}

async function onDrop(targetId: string) {
  const src = dragId.value;
  if (!src || src === targetId) return;
  // Swap within the reactive data
  for (const g of groups.value ?? []) {
    const ids = g.items.map((i) => i.id);
    const from = ids.indexOf(src);
    const to = ids.indexOf(targetId);
    if (from === -1 || to === -1) continue;
    const next = [...ids];
    next.splice(to, 0, next.splice(from, 1)[0]!);
    g.items = next.map((id) => g.items.find((i) => i.id === id)!);
  }
  dragId.value = null;
  const allIds = (groups.value ?? []).flatMap((g) => g.items.map((i) => i.id));
  await $fetch("/api/customizer/reorder", { method: "POST", body: { orderedIds: allIds } });
}
</script>

<template>
  <div>
    <p class="text-xs mb-4" style="color: var(--color-text-muted);">{{ locale.t("customizer.hint") }}</p>

    <div class="flex flex-col gap-4">
      <div v-for="group in groups" :key="group.category.id">
        <h3 class="text-sm font-semibold mb-2 uppercase tracking-wide" style="color: var(--color-accent);">
          {{ group.category.displayName }}
        </h3>
        <div class="flex flex-col gap-1.5">
          <div
            v-for="item in group.items"
            :key="item.id"
            draggable
            class="flex items-center gap-3 p-2.5 rounded-xl cursor-grab active:cursor-grabbing transition-opacity"
            :style="{ background: 'var(--color-surface)', opacity: item.isAvailable ? 1 : 0.45, outline: dragId === item.id ? '2px solid var(--color-accent)' : 'none', border: '1px solid var(--color-border)' }"
            @dragstart="onDragStart(item.id)"
            @dragover.prevent
            @drop="onDrop(item.id)"
          >
            <span class="text-lg">{{ item.signatureEmoji ?? "🍽️" }}</span>
            <div class="flex-1 min-w-0">
              <div class="text-sm font-semibold truncate" style="color: var(--color-text);">{{ item.name }}</div>
              <div class="text-xs" style="color: var(--color-text-muted);">{{ locale.money(item.price) }}</div>
            </div>
            <button class="px-2 py-1 rounded text-xs border-none cursor-pointer" style="background: var(--color-border); color: var(--color-text-muted);" @click="openEdit(item)">Edit</button>
            <button
              class="px-2 py-1 rounded text-xs border-none cursor-pointer"
              :style="{ background: item.isAvailable ? 'var(--color-available)' : 'var(--color-accent-2)', color: '#fff' }"
              @click="toggleAvailable(item)"
            >{{ item.isAvailable ? "On" : "Off" }}</button>
          </div>
        </div>
      </div>
    </div>

    <!-- Edit modal -->
    <div v-if="selectedItem" class="fixed inset-0 z-[60] flex items-center justify-center p-4" style="background: rgba(0,0,0,0.5);" @click="selectedItem = null">
      <div class="w-full max-w-sm rounded-2xl p-5" style="background: var(--color-surface); border: 1px solid var(--color-border);" @click.stop>
        <h3 class="font-serif text-lg font-bold mb-4" style="color: var(--color-text);">Edit item</h3>
        <label class="text-xs block mb-1" style="color: var(--color-text-muted);">Name</label>
        <input v-model="editName" class="w-full px-3 py-2 rounded-lg border text-sm mb-3" style="background: color-mix(in srgb, var(--color-accent) 6%, transparent); border-color: var(--color-border); color: var(--color-text);" />
        <label class="text-xs block mb-1" style="color: var(--color-text-muted);">Price (CZK)</label>
        <input v-model.number="editPrice" type="number" class="w-full px-3 py-2 rounded-lg border text-sm mb-4" style="background: color-mix(in srgb, var(--color-accent) 6%, transparent); border-color: var(--color-border); color: var(--color-text);" />
        <div class="flex gap-2">
          <button class="flex-1 py-2 rounded-lg border-none cursor-pointer font-semibold" style="background: var(--color-accent); color: #000;" @click="saveItem">
            {{ saved ? "✓ Saved" : locale.t("common.save") }}
          </button>
          <button class="flex-1 py-2 rounded-lg border cursor-pointer" style="border-color: var(--color-border); background: transparent; color: var(--color-text-muted);" @click="selectedItem = null">
            {{ locale.t("common.cancel") }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
