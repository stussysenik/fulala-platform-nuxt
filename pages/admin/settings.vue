// Admin settings — customize sidebar navigation: reorder, show/hide, pick icons.
<script setup lang="ts">
import { useNavCustomization } from "~/composables/useNavCustomization.ts";
import { useLocale } from "~/composables/useLocale.ts";
import PhIcon from "~/components/PhIcon.vue";

const nav = useNavCustomization();
const locale = useLocale();

// Drag state
const dragId = ref<string | null>(null);
const dragOverId = ref<string | null>(null);
const iconPickerId = ref<string | null>(null);

function onDragStart(id: string) {
  dragId.value = id;
}

function onDragOver(e: DragEvent, id: string) {
  e.preventDefault();
  dragOverId.value = id;
}

function onDragLeave() {
  dragOverId.value = null;
}

function onDrop(targetId: string) {
  if (!dragId.value || dragId.value === targetId) return;
  const ids = nav.items.value.map((i) => i.id);
  const fromIdx = ids.indexOf(dragId.value);
  const toIdx = ids.indexOf(targetId);
  if (fromIdx === -1 || toIdx === -1) return;
  ids.splice(fromIdx, 1);
  ids.splice(toIdx, 0, dragId.value);
  nav.reorder(ids);
  dragId.value = null;
  dragOverId.value = null;
}

function onDragEnd() {
  dragId.value = null;
  dragOverId.value = null;
}

// Keyboard reorder: move with arrow keys
function onKeydown(e: KeyboardEvent, id: string) {
  if (e.key === "ArrowUp") {
    e.preventDefault();
    nav.move(id, -1);
  } else if (e.key === "ArrowDown") {
    e.preventDefault();
    nav.move(id, 1);
  }
}

function toggleIconPicker(id: string) {
  iconPickerId.value = iconPickerId.value === id ? null : id;
}

function pickIcon(id: string, icon: string) {
  nav.setIcon(id, icon);
  iconPickerId.value = null;
}

// Close icon picker on outside click
function closePicker() {
  iconPickerId.value = null;
}
</script>

<template>
  <div class="nav-settings" @click="closePicker">
    <div class="nav-settings-header">
      <h2>Sidebar Navigation</h2>
      <p class="nav-settings-subtitle">
        Drag to reorder, toggle visibility, or click the icon to pick a new one.
      </p>
      <button class="nav-reset-btn" @click="nav.reset()">
        <PhIcon name="PhArrowCounterClockwise" :size="14" />
        Reset to defaults
      </button>
    </div>

    <div class="nav-settings-list">
      <div
        v-for="item in nav.items.value"
        :key="item.id"
        class="nav-settings-item"
        :class="{
          'is-dragging': dragId === item.id,
          'is-drag-over': dragOverId === item.id && dragId !== item.id,
          'is-hidden': !item.visible,
        }"
        :draggable="true"
        @dragstart="onDragStart(item.id)"
        @dragover="onDragOver($event, item.id)"
        @dragleave="onDragLeave"
        @drop="onDrop(item.id)"
        @dragend="onDragEnd"
        tabindex="0"
        @keydown="onKeydown($event, item.id)"
      >
        <!-- Drag handle -->
        <span class="nav-drag-handle">
          <PhIcon name="PhDotsSixVertical" :size="16" />
        </span>

        <!-- Icon picker trigger -->
        <button
          class="nav-icon-btn"
          :class="{ 'is-active': iconPickerId === item.id }"
          @click.stop="toggleIconPicker(item.id)"
          title="Change icon"
        >
          <PhIcon :name="item.icon" :size="18" />
        </button>

        <!-- Label -->
        <span class="nav-item-label">{{ locale.t(item.labelKey) }}</span>

        <!-- Controls -->
        <div class="nav-item-controls">
          <!-- Move up/down -->
          <button class="nav-ctrl-btn" @click="nav.move(item.id, -1)" title="Move up">
            <PhIcon name="PhCaretUp" :size="14" />
          </button>
          <button class="nav-ctrl-btn" @click="nav.move(item.id, 1)" title="Move down">
            <PhIcon name="PhCaretDown" :size="14" />
          </button>
          <!-- Visibility toggle -->
          <button
            class="nav-ctrl-btn nav-visibility-btn"
            :class="{ 'is-off': !item.visible }"
            @click="nav.toggleVisible(item.id)"
            :title="item.visible ? 'Hide from sidebar' : 'Show in sidebar'"
          >
            <PhIcon :name="item.visible ? 'PhEye' : 'PhEyeSlash'" :size="14" />
          </button>
        </div>

        <!-- Icon picker dropdown -->
        <div
          v-if="iconPickerId === item.id"
          class="nav-icon-picker"
          @click.stop
        >
          <button
            v-for="icon in nav.availableIcons"
            :key="icon"
            class="nav-icon-option"
            :class="{ 'is-selected': item.icon === icon }"
            @click="pickIcon(item.id, icon)"
          >
            <PhIcon :name="icon" :size="18" />
          </button>
        </div>
      </div>
    </div>

    <div class="nav-settings-footer">
      <p>
        <PhIcon name="PhInfo" :size="13" />
        Changes are saved automatically and stored in your browser.
      </p>
    </div>
  </div>
</template>

<style scoped>
.nav-settings {
  padding: 1.5rem;
  max-width: 560px;
}

.nav-settings-header {
  margin-bottom: 1.5rem;
}
.nav-settings-header h2 {
  font-size: 1.1rem;
  font-weight: 600;
  color: #2C2C2C;
  margin: 0 0 0.25rem;
}
.nav-settings-subtitle {
  font-size: 0.78rem;
  color: #888;
  margin: 0 0 0.75rem;
}
.nav-reset-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  background: none;
  border: 1px solid #E8E8E4;
  border-radius: 0.4rem;
  padding: 0.35rem 0.7rem;
  font-size: 0.72rem;
  color: #6B6B6B;
  cursor: pointer;
  transition: all 0.15s ease;
}
.nav-reset-btn:hover {
  border-color: #E83636;
  color: #E83636;
}

/* ── Settings list ── */
.nav-settings-list {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.nav-settings-item {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.6rem 0.75rem;
  background: #fff;
  border: 1px solid #E8E8E4;
  border-radius: 0.5rem;
  position: relative;
  transition: all 0.15s ease;
  cursor: grab;
}
.nav-settings-item:hover {
  border-color: #d0d0cc;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.04);
}
.nav-settings-item.is-dragging {
  opacity: 0.5;
  cursor: grabbing;
}
.nav-settings-item.is-drag-over {
  border-color: #E83636;
  box-shadow: 0 0 0 2px rgba(232, 54, 54, 0.15);
}
.nav-settings-item.is-hidden {
  opacity: 0.55;
}
.nav-settings-item:focus-visible {
  outline: 2px solid #E83636;
  outline-offset: 1px;
}

/* Drag handle */
.nav-drag-handle {
  color: #bbb;
  cursor: grab;
  display: flex;
  flex-shrink: 0;
}
.nav-drag-handle:active {
  cursor: grabbing;
}

/* Icon button */
.nav-icon-btn {
  width: 2rem;
  height: 2rem;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid #E8E8E4;
  border-radius: 0.4rem;
  background: #fafaf8;
  cursor: pointer;
  transition: all 0.15s ease;
  flex-shrink: 0;
}
.nav-icon-btn:hover {
  border-color: #E83636;
  color: #E83636;
}
.nav-icon-btn.is-active {
  border-color: #E83636;
  background: rgba(232, 54, 54, 0.06);
  color: #E83636;
}

/* Label */
.nav-item-label {
  flex: 1;
  font-size: 0.82rem;
  font-weight: 500;
  color: #2C2C2C;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Controls */
.nav-item-controls {
  display: flex;
  gap: 0.15rem;
  flex-shrink: 0;
}
.nav-ctrl-btn {
  width: 1.6rem;
  height: 1.6rem;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  background: none;
  border-radius: 0.3rem;
  color: #999;
  cursor: pointer;
  transition: all 0.12s ease;
}
.nav-ctrl-btn:hover {
  background: rgba(0, 0, 0, 0.05);
  color: #2C2C2C;
}
.nav-visibility-btn.is-off {
  color: #ccc;
}
.nav-visibility-btn.is-off:hover {
  color: #E83636;
}

/* ── Icon picker ── */
.nav-icon-picker {
  position: absolute;
  top: 100%;
  left: 2.6rem;
  margin-top: 0.35rem;
  background: #fff;
  border: 1px solid #E8E8E4;
  border-radius: 0.5rem;
  padding: 0.5rem;
  display: grid;
  grid-template-columns: repeat(8, 1fr);
  gap: 0.2rem;
  z-index: 50;
  box-shadow: 0 4px 20px -4px rgba(0, 0, 0, 0.12);
  max-width: 20rem;
}
.nav-icon-option {
  width: 2rem;
  height: 2rem;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  background: none;
  border-radius: 0.3rem;
  color: #555;
  cursor: pointer;
  transition: all 0.1s ease;
}
.nav-icon-option:hover {
  background: rgba(232, 54, 54, 0.08);
  color: #E83636;
}
.nav-icon-option.is-selected {
  background: rgba(232, 54, 54, 0.12);
  color: #E83636;
}

/* ── Footer ── */
.nav-settings-footer {
  margin-top: 1.5rem;
  padding-top: 1rem;
  border-top: 1px solid #eee;
}
.nav-settings-footer p {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.7rem;
  color: #aaa;
  margin: 0;
}
</style>
