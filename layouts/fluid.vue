<script setup lang="ts">
// ============================================================================
// Fluid One-Page layout — the scroll shell. Wraps a single-page scrolling
// experience with dot navigation + progress bar. No header/footer chrome —
// the sections own the full viewport.
// ============================================================================
import { ref, onMounted, onUnmounted } from "vue";

const activeIndex = ref(0);
const progress = ref(0);
const shellRef = ref<HTMLElement | null>(null);

const sections = [
  { id: "hero", label: "Home" },
  { id: "menu", label: "Menu" },
  { id: "story", label: "Story" },
  { id: "order", label: "Order" },
  { id: "contact", label: "Contact" },
];

const visibleSections = ref<Set<string>>(new Set());
let observers: IntersectionObserver[] = [];
let scrollHandler: ((e: Event) => void) | null = null;

function goToSection(index: number) {
  const el = shellRef.value;
  if (!el) return;
  const target = el.querySelectorAll(".fluid-section")[index] as HTMLElement | undefined;
  if (target) target.scrollIntoView({ behavior: "smooth" });
}

onMounted(() => {
  const el = shellRef.value;
  if (!el) return;

  // Progress + active index
  scrollHandler = () => {
    const maxScroll = el.scrollHeight - el.clientHeight;
    progress.value = maxScroll > 0 ? el.scrollTop / maxScroll : 0;
    const scrollMid = el.scrollTop + el.clientHeight / 2;
    const secs = el.querySelectorAll(".fluid-section");
    for (let i = 0; i < secs.length; i++) {
      const sec = secs[i] as HTMLElement;
      if (scrollMid >= sec.offsetTop && scrollMid < sec.offsetTop + sec.offsetHeight) {
        activeIndex.value = i;
        break;
      }
    }
  };
  el.addEventListener("scroll", scrollHandler, { passive: true });

  // Reveal on visible (threshold 0.3 = section substantially in view)
  const sectionEls = el.querySelectorAll(".fluid-section");
  sectionEls.forEach((sec) => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.3) {
            const id = (entry.target as HTMLElement).dataset.sectionId;
            if (id) visibleSections.value.add(id);
            const reveals = entry.target.querySelectorAll(".fluid-reveal");
            reveals.forEach((r) => r.classList.add("is-visible"));
          }
        }
      },
      { threshold: [0, 0.3, 0.6] },
    );
    observer.observe(sec);
    observers.push(observer);
  });
});

onUnmounted(() => {
  if (shellRef.value && scrollHandler) shellRef.value.removeEventListener("scroll", scrollHandler);
  observers.forEach((o) => o.disconnect());
});
</script>

<template>
  <div class="fluid-root">
    <!-- Progress bar -->
    <div class="fluid-progress" :style="{ width: `${progress * 100}%` }" />

    <!-- Dot navigation -->
    <nav class="fluid-dots" aria-label="Section navigation">
      <button
        v-for="(s, i) in sections"
        :key="s.id"
        class="fluid-dot"
        :class="{ 'is-active': activeIndex === i }"
        :aria-label="`Go to ${s.label}`"
        :aria-current="activeIndex === i ? 'true' : undefined"
        @click="goToSection(i)"
      />
    </nav>

    <!-- Scroll shell -->
    <div ref="shellRef" class="fluid-shell">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.fluid-root {
  position: relative;
  height: 100dvh;
  overflow: hidden;
}
</style>
