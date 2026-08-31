// Dynamic Phosphor icon renderer — resolves icon name string to component.
// Usage: <PhIcon name="PhHouse" :size="18" />
<script setup lang="ts">
import * as icons from "@phosphor-icons/vue";

const props = defineProps<{
  name: string;
  size?: number | string;
  weight?: "thin" | "light" | "regular" | "bold" | "fill" | "duotone";
  color?: string;
}>();

const iconComponent = computed(() => {
  const key = props.name as keyof typeof icons;
  return icons[key] || icons.PhQuestion;
});
</script>

<template>
  <component
    :is="iconComponent"
    :size="size ?? 18"
    :weight="weight ?? 'regular'"
    :color="color"
  />
</template>
