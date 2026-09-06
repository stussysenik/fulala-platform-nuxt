<script setup lang="ts">
// MenuItemCard — professional image-forward dish card.
// Large hero image, clean typography, satisfying add interaction.
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useLocale } from '~/composables/useLocale.ts'
import type { MenuItem } from '~/utils/types.ts'

const props = defineProps<{ item: MenuItem; display?: boolean }>()
const emit = defineEmits<{ add: [] }>()

const locale = useLocale()
const pop = ref(false)
const added = ref(false)

// Scroll-triggered entrance
const cardEl = ref<HTMLElement | null>(null)
const visible = ref(false)
let observer: IntersectionObserver | null = null

onMounted(() => {
  if (!cardEl.value) return
  observer = new IntersectionObserver(
    entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          visible.value = true
          observer?.disconnect()
          break
        }
      }
    },
    { rootMargin: '40px', threshold: 0.05 },
  )
  observer.observe(cardEl.value)
})
onUnmounted(() => observer?.disconnect())

function handleAdd() {
  if (!props.item.isAvailable) return
  emit('add')
  pop.value = true
  added.value = true
  setTimeout(() => (pop.value = false), 400)
  setTimeout(() => (added.value = false), 1200)
}

const primaryName = computed(() =>
  locale.locale.value === 'cs' && props.item.nameLocal ? props.item.nameLocal : props.item.name,
)
</script>

<template>
  <article
    ref="cardEl"
    class="dish-card"
    :class="{ 'dish-card-visible': visible, 'dish-card-unavailable': !item.isAvailable }"
    :style="{ '--stagger': (item.sortOrder % 4) * 80 + 'ms' }"
  >
    <!-- Image hero -->
    <div v-if="item.imageUrl" class="dish-image-wrap">
      <img :src="item.imageUrl" :alt="item.name" loading="lazy" class="dish-image" />
      <div v-if="item.isFeatured" class="dish-badge dish-badge-featured">★ Chef's pick</div>
      <div v-if="!item.isAvailable" class="dish-soldout">
        <span>Sold out</span>
      </div>
    </div>
    <!-- No image placeholder -->
    <div v-else class="dish-image-wrap dish-image-placeholder">
      <span class="dish-emoji">{{ item.signatureEmoji || "🍽️" }}</span>
      <div v-if="item.isFeatured" class="dish-badge dish-badge-featured">★ Chef's pick</div>
    </div>

    <!-- Info -->
    <div class="dish-info">
      <div class="dish-top-row">
        <h3 class="dish-name">{{ primaryName }}</h3>
      </div>
      <div v-if="item.nameChinese" class="dish-chinese">{{ item.nameChinese }}</div>
      <p v-if="item.description" class="dish-desc">{{ item.description }}</p>
      <div class="dish-bottom-row">
        <span class="dish-price">{{ locale.money(item.price) }}</span>
        <div v-if="item.isGlutenFree || item.isSweet" class="dish-tags">
          <span v-if="item.isGlutenFree" class="dish-tag gf">GF</span>
          <span v-if="item.isSweet" class="dish-tag sweet">Sweet</span>
        </div>
      </div>
    </div>

    <!-- Add button -->
    <button
      v-if="!display"
      class="dish-add"
      :class="{ 'dish-add-pop': pop, 'dish-add-added': added }"
      :disabled="!item.isAvailable"
      @click="handleAdd"
    >
      <span class="dish-add-icon">{{ added ? "✓" : "+" }}</span>
    </button>
  </article>
</template>

<style scoped>
.dish-card {
  display: flex;
  flex-direction: column;
  background: #fff;
  border-radius: 1.25rem;
  overflow: hidden;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04), 0 1px 2px rgba(0, 0, 0, 0.03);
  transition: transform 0.3s var(--anim-ease-enter), box-shadow 0.3s ease;
  opacity: 0;
  transform: translateY(20px);
  position: relative;
}
.dish-card-visible {
  animation: dish-in 0.5s var(--anim-ease-enter) var(--stagger, 0ms) forwards;
}
@keyframes dish-in {
  to { opacity: 1; transform: translateY(0); }
}
.dish-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 12px 35px -8px rgba(0, 0, 0, 0.1), 0 4px 12px -4px rgba(0, 0, 0, 0.05);
}
.dish-card-unavailable {
  opacity: 0.5;
  filter: grayscale(0.4);
}
.dish-card-unavailable:hover {
  transform: none;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04), 0 1px 2px rgba(0, 0, 0, 0.03);
}

/* Image */
.dish-image-wrap {
  position: relative;
  width: 100%;
  aspect-ratio: 3 / 2;
  overflow: hidden;
  background: linear-gradient(135deg, var(--color-surface) 0%, var(--color-accent-2) 100%);
}
.dish-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.6s ease;
}
.dish-card:hover .dish-image {
  transform: scale(1.06);
}
.dish-image-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
}
.dish-emoji {
  font-size: 3.5rem;
  opacity: 0.5;
}

/* Badges */
.dish-badge {
  position: absolute;
  top: 0.75rem;
  left: 0.75rem;
  padding: 0.3rem 0.7rem;
  border-radius: 999px;
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.02em;
}
.dish-badge-featured {
  background: var(--color-fulala-red);
  color: #fff;
  box-shadow: 0 2px 10px color-mix(in srgb, var(--color-fulala-red) 30%, transparent);
}
.dish-soldout {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.55);
  backdrop-filter: blur(2px);
}
.dish-soldout span {
  color: #fff;
  font-weight: 700;
  font-size: 0.85rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  padding: 0.4rem 1rem;
  border: 2px solid rgba(255, 255, 255, 0.6);
  border-radius: 999px;
}

/* Info */
.dish-info {
  padding: 1rem 1.1rem 1.1rem;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  flex: 1;
}
.dish-top-row {
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
}
.dish-name {
  font-size: 1rem;
  font-weight: 700;
  color: var(--color-text);
  margin: 0;
  line-height: 1.25;
  flex: 1;
  letter-spacing: -0.01em;
}
.dish-chinese {
  font-size: 0.8rem;
  color: var(--color-text-muted);
  font-weight: 500;
}
.dish-desc {
  font-size: 0.8rem;
  color: var(--color-text-muted);
  line-height: 1.45;
  margin: 0;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.dish-bottom-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: auto;
  padding-top: 0.5rem;
}
.dish-price {
  font-size: 1.1rem;
  font-weight: 800;
  color: var(--color-fulala-red);
  letter-spacing: -0.01em;
}
.dish-tags {
  display: flex;
  gap: 0.3rem;
}
.dish-tag {
  font-size: 0.6rem;
  font-weight: 700;
  padding: 0.2rem 0.5rem;
  border-radius: 999px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
.dish-tag.gf { background: color-mix(in srgb, var(--color-available) 12%, transparent); color: var(--color-available); }
.dish-tag.sweet { background: color-mix(in srgb, var(--color-soy-brown) 12%, transparent); color: var(--color-soy-brown); }

/* Add button */
.dish-add {
  position: absolute;
  bottom: 1rem;
  right: 1rem;
  width: 2.75rem;
  height: 2.75rem;
  border-radius: 50%;
  border: none;
  background: var(--color-fulala-red);
  color: #fff;
  font-size: 1.4rem;
  font-weight: 700;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 15px color-mix(in srgb, var(--color-fulala-red) 30%, transparent);
  transition: transform 0.2s var(--anim-ease-enter), background 0.2s ease, box-shadow 0.2s ease;
}
.dish-add:hover {
  transform: scale(1.1);
  box-shadow: 0 6px 20px color-mix(in srgb, var(--color-fulala-red) 40%, transparent);
}
.dish-add:active {
  transform: scale(0.92);
}
.dish-add-pop {
  animation: add-pop 0.4s var(--anim-ease-enter);
}
.dish-add-added {
  background: var(--color-available);
  box-shadow: 0 4px 15px color-mix(in srgb, var(--color-available) 35%, transparent);
}
.dish-add:disabled {
  background: var(--color-border);
  color: var(--color-text-muted);
  cursor: not-allowed;
  box-shadow: none;
}
.dish-add:disabled:hover {
  transform: none;
  box-shadow: none;
}
@keyframes add-pop {
  0% { transform: scale(1); }
  40% { transform: scale(1.3); }
  100% { transform: scale(1); }
}
.dish-add-icon {
  line-height: 1;
  margin-top: -0.05rem;
}

@media (prefers-reduced-motion: reduce) {
  .dish-card { opacity: 1; transform: none; }
  .dish-card-visible { animation: none; }
  .dish-image { transition: none; }
}
</style>
