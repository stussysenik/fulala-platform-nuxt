<script setup lang="ts">
// Menu item card — single item with add-to-cart + pop animation.
import { ref } from "vue";
import type { MenuItem } from "~/utils/types.ts";
import { useLocale } from "~/composables/useLocale.ts";

const props = defineProps<{ item: MenuItem }>();
const emit = defineEmits<{ add: [] }>();

const locale = useLocale();
const pop = ref(false);

function handleAdd() {
  emit("add");
  pop.value = true;
  setTimeout(() => (pop.value = false), 350);
}
</script>

<template>
  <div class="rounded-2xl p-4 flex gap-4 transition-all hover:translate-y-[-2px]" style="background: var(--color-surface); border: 1px solid var(--color-border);">
    <div class="w-20 h-20 rounded-xl flex items-center justify-center text-3xl shrink-0" style="background: color-mix(in srgb, var(--color-accent) 8%, transparent);">
      {{ props.item.signatureEmoji ?? "🍽️" }}
    </div>
    <div class="flex-1 min-w-0">
      <div class="flex items-start justify-between gap-2">
        <div>
          <div class="flex items-center gap-2">
            <span class="font-semibold" style="color: var(--color-text);">{{ props.item.name }}</span>
            <span v-if="props.item.isFeatured" class="text-xs px-1.5 py-0.5 rounded-full" style="background: var(--color-accent); color: #000;">★</span>
          </div>
          <span v-if="props.item.nameLocal" class="text-xs" style="color: var(--color-text-muted);">{{ props.item.nameLocal }}</span>
        </div>
        <span class="font-mono font-semibold shrink-0" style="color: var(--color-accent);">{{ locale.money(props.item.price) }}</span>
      </div>
      <p v-if="props.item.description" class="text-xs mt-1 line-clamp-2" style="color: var(--color-text-muted);">{{ props.item.description }}</p>
      <div class="flex items-center gap-1.5 mt-2">
        <span v-for="tag in props.item.dietaryTags ?? []" :key="tag" class="text-[10px] px-1.5 py-0.5 rounded" style="background: color-mix(in srgb, var(--color-accent) 8%, transparent); color: var(--color-text-muted);">
          {{ tag }}
        </span>
      </div>
      <div class="mt-3 flex justify-end">
        <button
          class="px-4 py-1.5 rounded-full border-none cursor-pointer text-sm font-semibold transition-transform"
          :style="{ background: pop ? 'var(--color-available)' : 'var(--color-accent)', color: '#000', transform: pop ? 'scale(1.1)' : 'scale(1)' }"
          @click="handleAdd"
        >
          + {{ locale.t("menu.addToCart") }}
        </button>
      </div>
    </div>
  </div>
</template>
