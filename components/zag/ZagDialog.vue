<script setup lang="ts">
/**
 * ZagDialog — accessible modal dialog powered by Zag.js.
 * Pattern: machine → connect → render. Focus trap, ESC close, backdrop click.
 *
 * <ZagDialog :open="isOpen" title="Confirm action" @close="isOpen = false">
 *   <p>Are you sure?</p>
 *   <template #footer>
 *     <button @click="isOpen = false">Cancel</button>
 *   </template>
 * </ZagDialog>
 */
import { useMachine, normalizeProps } from "@zag-js/vue";
import { dialog } from "@zag-js/dialog";
import { computed } from "vue";

const props = defineProps<{
  open: boolean;
  title: string;
}>();

const emit = defineEmits<{
  close: [];
}>();

const [state, send] = useMachine(
  dialog.machine({
    id: crypto.randomUUID(),
    closeOnOutsideClick: true,
    closeOnEsc: true,
    onOpenChange({ open }) {
      if (!open) emit("close");
    },
  }),
);

const api = computed(() =>
  dialog.connect(state.value, send, normalizeProps),
);

// Watch external open prop
watch(() => props.open, (val) => {
  if (val) api.value.open();
  else api.value.close();
});
</script>

<template>
  <Teleport to="body">
    <div v-if="api.isOpen" v-bind="api.getBackdropProps()" class="zag-dialog-backdrop" />
    <div v-if="api.isOpen" v-bind="api.getPositionerProps()" class="zag-dialog-positioner">
      <div v-bind="api.getContentProps()" class="zag-dialog-content">
        <h3 v-bind="api.getTitleProps()" class="zag-dialog-title">{{ title }}</h3>
        <div v-bind="api.getDescriptionProps()" class="zag-dialog-body">
          <slot />
        </div>
        <div v-if="$slots.footer" class="zag-dialog-footer">
          <slot name="footer" />
        </div>
        <button v-bind="api.getCloseTriggerProps()" class="zag-dialog-close" aria-label="Close">
          ✕
        </button>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.zag-dialog-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.4);
  backdrop-filter: blur(2px);
  z-index: 100;
  animation: dialog-fade 0.15s ease;
}
@keyframes dialog-fade {
  from { opacity: 0; }
  to { opacity: 1; }
}
.zag-dialog-positioner {
  position: fixed;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 101;
  pointer-events: none;
  padding: var(--grid-margin);
}
.zag-dialog-content {
  background: #fff;
  border-radius: 1rem;
  box-shadow: 0 20px 60px -10px rgba(0, 0, 0, 0.2);
  width: 100%;
  max-width: 420px;
  padding: var(--space-6);
  position: relative;
  pointer-events: auto;
  animation: dialog-enter 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
}
@keyframes dialog-enter {
  from { opacity: 0; transform: scale(0.95) translateY(8px); }
  to { opacity: 1; transform: scale(1) translateY(0); }
}
.zag-dialog-title {
  font-size: 1.1rem;
  font-weight: 700;
  color: var(--color-text);
  margin: 0 0 var(--space-3);
  padding-right: var(--space-6);
}
.zag-dialog-body {
  font-size: 0.85rem;
  color: var(--color-text-muted);
  line-height: 1.5;
}
.zag-dialog-footer {
  display: flex;
  gap: var(--space-3);
  justify-content: flex-end;
  margin-top: var(--space-5);
}
.zag-dialog-close {
  position: absolute;
  top: var(--space-4);
  right: var(--space-4);
  width: var(--touch-min);
  height: var(--touch-min);
  border: none;
  background: none;
  color: var(--color-text-muted);
  font-size: 1rem;
  cursor: pointer;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.1s ease;
}
.zag-dialog-close:hover {
  background: #f5f5f2;
  color: var(--color-text);
}
</style>
