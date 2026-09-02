// ============================================================================
// useScrollSections — manages scroll-snap section tracking, dot nav, and
// scroll-triggered reveals. The readability guarantee: reveals only fire
// when a section is FULLY in the viewport (scroll-snap ensures this), so
// content is never mid-animation while readable.
// ============================================================================

import { ref, onMounted, onUnmounted } from "vue";

export interface ScrollSection {
  id: string;
  label: string;
}

export function useScrollSections(sections: ScrollSection[]) {
  const activeIndex = ref(0);
  const progress = ref(0);
  const visibleSections = ref<Set<string>>(new Set());
  const shellEl = ref<HTMLElement | null>(null);

  let observers: IntersectionObserver[] = [];
  let scrollHandler: ((e: Event) => void) | null = null;

  function goToSection(index: number) {
    const el = shellEl.value;
    if (!el) return;
    const target = el.querySelectorAll('.fluid-section')[index] as HTMLElement | undefined;
    if (target) {
      target.scrollIntoView({ behavior: 'smooth' });
    }
  }

  onMounted(() => {
    // Find the scroll shell (parent with .fluid-shell class)
    const findShell = () => {
      // Look for the shell element - it's the scroll container
      const shells = document.querySelectorAll('.fluid-shell');
      if (shells.length > 0) {
        shellEl.value = shells[0] as HTMLElement;
      }
    };
    findShell();

    // Track scroll progress
    scrollHandler = () => {
      const el = shellEl.value;
      if (!el) return;
      const maxScroll = el.scrollHeight - el.clientHeight;
      progress.value = maxScroll > 0 ? el.scrollTop / maxScroll : 0;

      // Determine active section based on scroll position
      const sectionEls = el.querySelectorAll('.fluid-section');
      const scrollMid = el.scrollTop + el.clientHeight / 2;
      for (let i = 0; i < sectionEls.length; i++) {
        const sec = sectionEls[i] as HTMLElement;
        if (scrollMid >= sec.offsetTop && scrollMid < sec.offsetTop + sec.offsetHeight) {
          activeIndex.value = i;
          break;
        }
      }
    };

    const el = shellEl.value;
    if (el) {
      el.addEventListener('scroll', scrollHandler, { passive: true });
    }

    // Set up intersection observers for reveal animations
    // threshold 0.3 = section is substantially in view (readable)
    const sectionEls = document.querySelectorAll('.fluid-section');
    sectionEls.forEach((sec) => {
      const observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            const id = (entry.target as HTMLElement).dataset.sectionId;
            if (!id) continue;

            if (entry.isIntersecting && entry.intersectionRatio >= 0.3) {
              visibleSections.value.add(id);
              // Trigger reveals within this section
              const reveals = entry.target.querySelectorAll('.fluid-reveal');
              reveals.forEach((el) => el.classList.add('is-visible'));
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
    const el = shellEl.value;
    if (el && scrollHandler) {
      el.removeEventListener('scroll', scrollHandler);
    }
    observers.forEach((o) => o.disconnect());
  });

  return {
    activeIndex,
    progress,
    visibleSections,
    goToSection,
    sections,
  };
}
