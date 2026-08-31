<script setup lang="ts">
// MenuItemCard — image-forward dish card. The photo is the hero.
import { ref, onMounted, onUnmounted } from "vue";
import type { MenuItem } from "~/utils/types.ts";
import { useLocale } from "~/composables/useLocale.ts";

const props = defineProps<{ item: MenuItem; display?: boolean }>();
const emit = defineEmits<{ add: [] }>();

const locale = useLocale();
const pop = ref(false);

// Scroll-triggered entrance
const cardEl = ref<HTMLElement | null>(null);
const visible = ref(false);
let observer: IntersectionObserver | null = null;

onMounted(() => {
  if (!cardEl.value) return;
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
    { rootMargin: "30px", threshold: 0.05 },
  );
  observer.observe(cardEl.value);
});
onUnmounted(() => observer?.disconnect());

function handleAdd() {
  emit("add");
  pop.value = true;
  setTimeout(() => (pop.value = false), 400);
}

const primaryName = locale.locale.value === "cs" && props.item.nameLocal ? props.item.nameLocal : props.item.name;
</script>

<template>
  <article
    ref="cardEl"
    class="dish-card"
    :class="{ 'dish-card-visible': visible, 'dish-card-unavailable': !item.isAvailable }"
    :style="{ '--stagger': item.sortOrder * 60 + 'ms' }"
  >
    <!-- Image hero -->
    <div v-if="item.imageUrl" class="dish-image-wrap">
      <img :src="item.imageUrl" :alt="item.name" loading="lazy" class="dish-image" />
      <div v-if="item.isFeatured" class="dish-badge dish-badge-featured">★</div>
      <div v-if="!item.isAvailable" class="dish-soldout">Sold out</div>
    </div>
    <!-- No image placeholder -->
    <div v-else class="dish-image-wrap dish-image-placeholder">
      <span class="dish-emoji">{{ item.signatureEmoji || "🍽️" }}</span>
      <div v-if="item.isFeatured" class="dish-badge dish-badge-featured">★</div>
    </div>

    <!-- Info -->
    <div class="dish-info">
      <div class="dish-top-row">
        <h3 class="dish-name">{{ primaryName }}</h3>
        <span class="dish-price">{{ locale.money(item.price) }}</span>
      </div>
      <div class="dish-meta">
        <span v-if="item.nameChinese" class="dish-chinese">{{ item.nameChinese }}</span>
        <span v-if="item.signatureEmoji" class="dish-emoji-sm">{{ item.signatureEmoji }}</span>
      </div>
      <p v-if="item.description" class="dish-desc">{{ item.description }}</p>
      <div v-if="item.isGlutenFree || item.isSweet" class="dish-tags">
        <span v-if="item.isGlutenFree" class="dish-tag gf">GF</span>
        <span v-if="item.isSweet" class="dish-tag sweet">Sweet</span>
      </div>
    </div>

    <!-- Add button -->
    <button
      v-if="!display"
      class="dish-add"
      :class="{ 'dish-add-pop': pop }"
      :disabled="!item.isAvailable"
      @click="handleAdd"
    >
      <span class="dish-add-icon">+</span>
    </button>
  </article>
</template>

<style scoped>
.dish-card {
  display: flex;
  flex-direction: column;
  background: #fff;
  border-radius: 1rem;
  overflow: hidden;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04), 0 1px 2px rgba(0, 0, 0, 0.03);
  transition: transform 0.3s var(--anim-ease-enter), box-shadow 0.3s ease;
  opacity: 0;
  transform: translateY(16px);
  position: relative;
}
.dish-card-visible {
  animation: dish-in 0.5s var(--anim-ease-enter) var(--stagger, 0ms) forwards;
}
@keyframes dish-in {
  to { opacity: 1; transform: translateY(0); }
}
.dish-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 8px 25px -5px rgba(0, 0, 0, 0.08), 0 4px 10px -5px rgba(0, 0, 0, 0.04);
}
.dish-card-unavailable {
  opacity: 0.5;
  filter: grayscale(0.3);
}

/* Image */
.dish-image-wrap {
  position: relative;
  width: 100%;
  aspect-ratio: 4 / 3;
  overflow: hidden;
  background: linear-gradient(135deg, #f8f8f4 0%, #f0f0ec 100%);
}
.dish-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.6s ease;
}
.dish-card:hover .dish-image {
  transform: scale(1.05);
}
.dish-image-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
}
.dish-emoji {
  font-size: 3rem;
  opacity: 0.6;
}

/* Badges */
.dish-badge {
  position: absolute;
  top: 0.6rem;
  left: 0.6rem;
  width: 1.8rem;
  height: 1.8rem;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.85rem;
  font-weight: 700;
}
.dish-badge-featured {
  background: var(--color-accent);
  color: #fff;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
}
.dish-soldout {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.5);
  color: #fff;
  font-weight: 700;
  font-size: 0.85rem;
  letter-spacing: 0.05em;
  text-transform: uppercase;
}

/* Info */
.dish-info {
  padding: 0.85rem 1rem 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  flex: 1;
}
.dish-top-row {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 0.5rem;
}
.dish-name {
  font-size: 1rem;
  font-weight: 600;
  color: var(--color-text);
  margin: 0;
  line-height: 1.2;
  flex: 1;
  min-width: 0;
}
.dish-price {
  font-size: 1rem;
  font-weight: 700;
  color: var(--color-accent);
  white-space: nowrap;
}
.dish-meta {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}
.dish-chinese {
  font-size: 0.75rem;
  color: var(--color-text-muted);
}
.dish-emoji-sm {
  font-size: 0.85rem;
}
.dish-desc {
  font-size: 0.8rem;
  color: var(--color-text-muted);
  line-height: 1.4;
  margin: 0;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.dish-tags {
  display: flex;
  gap: 0.3rem;
  margin-top: 0.15rem;
}
.dish-tag {
  font-size: 0.65rem;
  font-weight: 700;
  padding: 0.15rem 0.45rem;
  border-radius: 999px;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}
.dish-tag.gf { background: rgba(22, 163, 74, 0.1); color: #15803d; }
.dish-tag.sweet { background: rgba(212, 167, 106, 0.15); color: #8B6914; }

/* Add button */
.dish-add {
  position: absolute;
  bottom: 0.85rem;
  right: 0.85rem;
  width: 2.5rem;
  height: 2.5rem;
  border-radius: 50%;
  border: none;
  background: var(--color-accent);
  color: #fff;
  font-size: 1.3rem;
  font-weight: 600;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.15);
  transition: transform 0.2s var(--anim-ease-enter), background 0.2s ease;
}
.dish-add:hover {
  transform: scale(1.1);
  filter: brightness(1.1);
}
.dish-add:active {
  transform: scale(0.95);
}
.dish-add-pop {
  animation: add-pop 0.4s var(--anim-ease-enter);
}
.dish-add:disabled {
  background: #ccc;
  cursor: not-allowed;
  box-shadow: none;
}
@keyframes add-pop {
  0% { transform: scale(1); }
  40% { transform: scale(1.25); background: var(--color-available); }
  100% { transform: scale(1); }
}
.dish-add-icon {
  line-height: 1;
  margin-top: -0.1rem;
}

@media (prefers-reduced-motion: reduce) {
  .dish-card { opacity: 1; transform: none; }
  .dish-card-visible { animation: none; }
  .dish-image { transition: none; }
}
</style>
