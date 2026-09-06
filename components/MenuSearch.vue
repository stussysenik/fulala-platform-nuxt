<script setup lang="ts">
// MenuSearch — search overlay with instant local results.
import { computed, ref, watch } from 'vue'
import { useLocale } from '~/composables/useLocale.ts'
import type { MenuItem } from '~/utils/types.ts'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: []; add: [item: MenuItem] }>()

const locale = useLocale()
const query = ref('')
const results = ref<MenuItem[]>([])
const searching = ref(false)
const searchTimeout = ref<ReturnType<typeof setTimeout> | null>(null)

watch(
  () => props.open,
  val => {
    if (val) {
      query.value = ''
      results.value = []
      setTimeout(() => document.querySelector<HTMLInputElement>('.search-input')?.focus(), 100)
    }
  },
)

watch(query, val => {
  if (searchTimeout.value) clearTimeout(searchTimeout.value)
  if (val.length < 2) {
    results.value = []
    searching.value = false
    return
  }
  searching.value = true
  searchTimeout.value = setTimeout(async () => {
    try {
      const res = await $fetch<{ results: MenuItem[] }>('/api/menu/search', { query: { q: val } })
      results.value = res.results
    } catch {
      results.value = []
    } finally {
      searching.value = false
    }
  }, 300)
})

function handleAdd(item: MenuItem) {
  emit('add', item)
}

const hasQuery = computed(() => query.value.length >= 2)
</script>

<template>
  <Transition name="search-overlay">
    <div v-if="open" class="search-overlay" @click="emit('close')">
      <Transition name="search-panel">
        <div v-if="open" class="search-panel" @click.stop>
          <!-- Search input -->
          <div class="search-input-wrap">
            <span class="search-icon">🔍</span>
            <input
              v-model="query"
              class="search-input"
              placeholder="Search dishes, ingredients…"
              type="text"
              autocomplete="off"
            />
            <button v-if="query" class="search-clear" @click="query = ''">✕</button>
          </div>

          <!-- Results -->
          <div class="search-results">
            <!-- Empty / start state -->
            <div v-if="!hasQuery" class="search-empty">
              <span class="search-empty-icon">🍜</span>
              <p>Search the menu</p>
            </div>

            <!-- Loading -->
            <div v-else-if="searching" class="search-loading">
              <div class="search-loading-dot" />
              <div class="search-loading-dot" />
              <div class="search-loading-dot" />
            </div>

            <!-- No results -->
            <div v-else-if="results.length === 0" class="search-empty">
              <span class="search-empty-icon">🔍</span>
              <p>No dishes found for "{{ query }}"</p>
            </div>

            <!-- Results list -->
            <div v-else class="search-list">
              <button
                v-for="item in results"
                :key="item.id"
                class="search-item"
                @click="handleAdd(item)"
              >
                <div class="search-item-image" :style="item.imageUrl ? { backgroundImage: `url(${item.imageUrl})` } : {}">
                  <span v-if="!item.imageUrl" class="search-item-emoji">{{ item.signatureEmoji || "🍽️" }}</span>
                </div>
                <div class="search-item-info">
                  <span class="search-item-name">{{ locale.locale.value === 'cs' && item.nameLocal ? item.nameLocal : item.name }}</span>
                  <span v-if="item.nameChinese" class="search-item-cn">{{ item.nameChinese }}</span>
                </div>
                <span class="search-item-price">{{ locale.money(item.price) }}</span>
                <span class="search-item-add">+</span>
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </div>
  </Transition>
</template>

<style scoped>
.search-overlay {
  position: fixed;
  inset: 0;
  z-index: 300;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding-top: 4rem;
}
.search-overlay-enter-active,
.search-overlay-leave-active {
  transition: opacity 0.25s ease;
}
.search-overlay-enter-from,
.search-overlay-leave-to {
  opacity: 0;
}

.search-panel {
  width: 100%;
  max-width: 480px;
  margin: 0 1rem;
  background: #fff;
  border-radius: 1.25rem;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.15);
  overflow: hidden;
}
.search-panel-enter-active {
  transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
}
.search-panel-leave-active {
  transition: all 0.2s ease;
}
.search-panel-enter-from {
  opacity: 0;
  transform: translateY(-10px) scale(0.98);
}
.search-panel-leave-to {
  opacity: 0;
  transform: translateY(-5px) scale(0.99);
}

/* Input */
.search-input-wrap {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 1rem 1.25rem;
  border-bottom: 1px solid var(--color-border);
}
.search-icon {
  font-size: 1.1rem;
  opacity: 0.5;
}
.search-input {
  flex: 1;
  border: none;
  background: none;
  font-size: 1rem;
  color: var(--color-text);
  outline: none;
  padding: 0;
}
.search-input::placeholder {
  color: var(--color-text-muted);
  opacity: 0.6;
}
.search-clear {
  width: 1.5rem;
  height: 1.5rem;
  border-radius: 50%;
  border: none;
  background: var(--color-border);
  color: var(--color-text-muted);
  font-size: 0.7rem;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* Results */
.search-results {
  max-height: 60vh;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
}

.search-empty {
  text-align: center;
  padding: 2.5rem 1.5rem;
  color: var(--color-text-muted);
}
.search-empty-icon {
  font-size: 2rem;
  display: block;
  margin-bottom: 0.5rem;
}
.search-empty p {
  margin: 0;
  font-size: 0.85rem;
}

.search-loading {
  display: flex;
  justify-content: center;
  gap: 0.35rem;
  padding: 2rem;
}
.search-loading-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--color-fulala-red);
  animation: dot-pulse 1.4s infinite;
}
.search-loading-dot:nth-child(2) { animation-delay: 0.2s; }
.search-loading-dot:nth-child(3) { animation-delay: 0.4s; }
@keyframes dot-pulse {
  0%, 80%, 100% { opacity: 0.3; transform: scale(0.8); }
  40% { opacity: 1; transform: scale(1); }
}

/* Results list */
.search-list {
  padding: 0.5rem;
}
.search-item {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.6rem;
  border-radius: 0.85rem;
  border: none;
  background: none;
  width: 100%;
  cursor: pointer;
  transition: background 0.15s ease;
  text-align: left;
}
.search-item:hover {
  background: rgba(0, 0, 0, 0.03);
}
.search-item-image {
  width: 3rem;
  height: 3rem;
  border-radius: 0.6rem;
  background-size: cover;
  background-position: center;
  background-color: var(--color-accent-2);
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}
.search-item-emoji {
  font-size: 1.3rem;
}
.search-item-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
}
.search-item-name {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--color-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.search-item-cn {
  font-size: 0.7rem;
  color: var(--color-text-muted);
}
.search-item-price {
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--color-fulala-red);
  flex-shrink: 0;
}
.search-item-add {
  width: 1.75rem;
  height: 1.75rem;
  border-radius: 50%;
  background: var(--color-fulala-red);
  color: #fff;
  font-size: 1rem;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

@media (max-width: 500px) {
  .search-overlay {
    padding-top: 1rem;
  }
}
</style>
