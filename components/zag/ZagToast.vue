<script setup lang="ts">
/**
 * ZagToast — renders game bus toasts with Zag.js transition patterns.
 * Drop into app.vue or any layout to show XP, level-ups, achievements.
 */
import { useGameBus } from "~/composables/useGameBus.ts";

const game = useGameBus();
</script>

<template>
  <div class="zag-toast-stack" aria-live="polite" aria-atomic="true">
    <TransitionGroup name="toast">
      <div
        v-for="t in game.toasts.value"
        :key="t.id"
        class="zag-toast"
        :class="`zag-toast--${t.kind}`"
        role="status"
      >
        <span class="zag-toast-icon">{{ t.icon }}</span>
        <div class="zag-toast-text">
          <span class="zag-toast-title">{{ t.title }}</span>
          <span class="zag-toast-msg">{{ t.message }}</span>
        </div>
        <button class="zag-toast-close" @click="game.dismissToast(t.id)" aria-label="Dismiss">✕</button>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.zag-toast-stack {
  position: fixed;
  top: var(--space-4);
  right: var(--space-4);
  z-index: 200;
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
  pointer-events: none;
  max-width: 320px;
}
.zag-toast {
  display: flex;
  align-items: center;
  gap: var(--space-3);
  padding: var(--space-3) var(--space-4);
  background: #fff;
  border: 1px solid var(--color-border);
  border-radius: 0.75rem;
  box-shadow: 0 8px 30px -8px rgba(0, 0, 0, 0.12);
  pointer-events: auto;
  min-width: 200px;
}
.zag-toast-icon {
  font-size: 1.25rem;
  flex-shrink: 0;
}
.zag-toast-text {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  flex: 1;
  min-width: 0;
}
.zag-toast-title {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--color-text);
}
.zag-toast-msg {
  font-size: 0.7rem;
  color: var(--color-text-muted);
}
.zag-toast-close {
  width: 1.5rem;
  height: 1.5rem;
  border: none;
  background: none;
  color: #ccc;
  cursor: pointer;
  font-size: 0.7rem;
  border-radius: 50%;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}
.zag-toast-close:hover {
  background: #f5f5f2;
  color: var(--color-text);
}
.zag-toast--level_up {
  border-color: rgba(232, 54, 54, 0.2);
  background: linear-gradient(135deg, #fff 0%, rgba(232, 54, 54, 0.03) 100%);
}
.zag-toast--achievement {
  border-color: rgba(217, 119, 6, 0.2);
  background: linear-gradient(135deg, #fff 0%, rgba(217, 119, 6, 0.03) 100%);
}

/* Transitions */
.toast-enter-active {
  transition: all 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.toast-leave-active {
  transition: all 0.2s ease;
}
.toast-enter-from {
  opacity: 0;
  transform: translateX(30px) scale(0.95);
}
.toast-leave-to {
  opacity: 0;
  transform: translateX(30px) scale(0.95);
}
</style>
