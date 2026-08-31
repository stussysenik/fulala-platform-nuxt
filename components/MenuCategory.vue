<script setup lang="ts">
// MenuCategory — a section of dishes with a styled header.
import { ref, computed, onMounted, onUnmounted } from "vue";
import type { Category, MenuItem } from "~/utils/types.ts";
import { useLocale } from "~/composables/useLocale.ts";
import MenuItemCard from "./MenuItemCard.vue";

const props = defineProps<{
  category: Category;
  items: MenuItem[];
  display?: boolean;
}>();

const emit = defineEmits<{ add: [item: MenuItem] }>();
const locale = useLocale();

const displayTitle = locale.locale.value === "cs" && props.category.displayNameLocal
  ? props.category.displayNameLocal
  : props.category.displayName;

const sortedItems = computed(() => [...props.items].sort((a, b) => a.sortOrder - b.sortOrder));
const availableItems = computed(() => sortedItems.value.filter((i) => i.isAvailable));
const unavailableItems = computed(() => sortedItems.value.filter((i) => !i.isAvailable));

// Scroll reveal
const sectionEl = ref<HTMLElement | null>(null);
const visible = ref(false);
let observer: IntersectionObserver | null = null;

onMounted(() => {
  if (!sectionEl.value) return;
  observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          visible.value = true;
          observer?.disconnect();
          break;
        }
      }
    },
    { rootMargin: "20px", threshold: 0.1 },
  );
  observer.observe(sectionEl.value);
});
onUnmounted(() => observer?.disconnect());
</script>

<template>
  <section
    v-if="category.isActive"
    ref="sectionEl"
    class="dish-section"
    :class="{ 'dish-section-visible': visible }"
  >
    <!-- Category header -->
    <div class="dish-section-header">
      <h2 class="dish-section-title">{{ displayTitle }}</h2>
      <p v-if="category.subtitle" class="dish-section-subtitle">{{ category.subtitle }}</p>
    </div>

    <!-- Dish grid -->
    <div class="dish-grid">
      <template v-for="item in availableItems" :key="item.id">
        <MenuItemCard :item="item" :display="display" @add="emit('add', item)" />
      </template>
      <template v-for="item in unavailableItems" :key="item.id">
        <MenuItemCard :item="item" :display="display" @add="emit('add', item)" />
      </template>
    </div>
  </section>
</template>

<style scoped>
.dish-section {
  opacity: 0;
  transform: translateY(12px);
  transition: opacity 0.5s ease, transform 0.5s ease;
}
.dish-section-visible {
  opacity: 1;
  transform: translateY(0);
}

.dish-section-header {
  margin-bottom: 1.25rem;
  padding-bottom: 0.6rem;
  border-bottom: 3px solid var(--color-accent);
}
.dish-section-title {
  font-size: 1.35rem;
  font-weight: 700;
  color: var(--color-text);
  margin: 0;
  line-height: 1.2;
}
.dish-section-subtitle {
  font-size: 0.85rem;
  color: var(--color-text-muted);
  margin: 0.2rem 0 0;
}

.dish-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 1.25rem;
}

@media (max-width: 500px) {
  .dish-grid {
    grid-template-columns: 1fr;
    gap: 1rem;
  }
}
@media (min-width: 768px) {
  .dish-grid {
    grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
    gap: 1.5rem;
  }
}
@media (min-width: 1100px) {
  .dish-grid {
    grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  }
}

@media (prefers-reduced-motion: reduce) {
  .dish-section { opacity: 1; transform: none; }
}
</style>
