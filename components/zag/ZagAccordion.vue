<script setup lang="ts">
/**
 * ZagAccordion — a Zag.js-powered accessible accordion.
 * Demonstrates the Zag.js pattern: machine → connect → render.
 * Every interactive component follows this: Zag state machine + Ark UI styling.
 */
import { useMachine, normalizeProps } from "@zag-js/vue";
import { accordion } from "@zag-js/accordion";
import { computed } from "vue";

const props = defineProps<{
  items: Array<{ id: string; title: string; subtitle?: string; content: string }>;
  multiple?: boolean;
}>();

const [state, send] = useMachine(
  accordion.machine({
    id: crypto.randomUUID(),
    multiple: props.multiple ?? false,
  }),
);

const api = computed(() =>
  accordion.connect(state.value, send, normalizeProps),
);
</script>

<template>
  <div v-bind="api.getRootProps()" class="zag-accordion">
    <div
      v-for="item in props.items"
      :key="item.id"
      v-bind="api.getItemProps({ value: item.id })"
      class="zag-item"
    >
      <button v-bind="api.getItemTriggerProps({ value: item.id })" class="zag-trigger">
        <span class="zag-trigger-text">
          <span class="zag-title">{{ item.title }}</span>
          <span v-if="item.subtitle" class="zag-subtitle">{{ item.subtitle }}</span>
        </span>
        <span v-bind="api.getItemIndicatorProps({ value: item.id })" class="zag-chevron">
          ▾
        </span>
      </button>
      <div v-bind="api.getItemContentProps({ value: item.id })" class="zag-content">
        <p>{{ item.content }}</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.zag-accordion {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}
.zag-item {
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  overflow: hidden;
  background: #fff;
}
.zag-trigger {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--space-4);
  background: none;
  border: none;
  cursor: pointer;
  text-align: left;
  min-height: var(--touch-min);
  transition: background 0.1s ease;
}
.zag-trigger:hover {
  background: #fafafa;
}
.zag-trigger-text {
  display: flex;
  flex-direction: column;
  gap: var(--space-1);
}
.zag-title {
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--color-text);
}
.zag-subtitle {
  font-size: 0.72rem;
  color: var(--color-text-muted);
}
.zag-chevron {
  font-size: 0.85rem;
  color: var(--color-text-muted);
  transition: transform 0.2s ease;
}
.zag-item[data-state='open'] .zag-chevron {
  transform: rotate(180deg);
}
.zag-content {
  padding: 0 var(--space-4) var(--space-4);
  font-size: 0.8rem;
  color: var(--color-text-muted);
  line-height: 1.5;
}
.zag-content p {
  margin: 0;
}
</style>
