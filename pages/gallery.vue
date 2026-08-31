<script setup lang="ts">
// ============================================================================
// Public gallery — masonry grid + lightbox. Faithful port of the reference
// /gallery (web-site). Category filter, keyboard nav, body scroll lock.
// ============================================================================
import { useLocale } from "~/composables/useLocale.ts";

definePageMeta({ layout: "default" });
const locale = useLocale();

interface GalleryImage { id: string; title: string | null; category: string; url: string }
interface Category { name: string }

const { data } = await useFetch<{ images: GalleryImage[]; categories: Category[] }>("/api/gallery");

const activeCategory = ref("all");
const lightboxItem = ref<GalleryImage | null>(null);
const lightboxIndex = ref(0);

const filtered = computed(() => {
  if (!data.value) return [];
  if (activeCategory.value === "all") return data.value.images;
  return data.value.images.filter((i) => i.category === activeCategory.value);
});

function openLightbox(item: GalleryImage, index: number) {
  lightboxItem.value = item;
  lightboxIndex.value = index;
  document.body.style.overflow = "hidden";
}
function closeLightbox() {
  lightboxItem.value = null;
  document.body.style.overflow = "";
}
function next() { lightboxIndex.value = (lightboxIndex.value + 1) % filtered.value.length; lightboxItem.value = filtered.value[lightboxIndex.value]; }
function prev() { lightboxIndex.value = (lightboxIndex.value - 1 + filtered.value.length) % filtered.value.length; lightboxItem.value = filtered.value[lightboxIndex.value]; }

function onKeydown(e: KeyboardEvent) {
  if (!lightboxItem.value) return;
  if (e.key === "Escape") closeLightbox();
  if (e.key === "ArrowRight") next();
  if (e.key === "ArrowLeft") prev();
}

onMounted(() => window.addEventListener("keydown", onKeydown));
onUnmounted(() => window.removeEventListener("keydown", onKeydown));
</script>

<template>
  <main class="min-h-screen pt-20 pb-12 bg-tiger-orange/30">
    <div class="mx-auto max-w-7xl px-4">
      <div class="mb-6 text-center">
        <h1 class="text-4xl md:text-5xl font-bold m-0 text-fulala-red">{{ locale.t("gallery.title") }}</h1>
        <p class="mt-2 text-sm text-soy-brown">{{ locale.t("gallery.subtitle") }}</p>
      </div>

      <!-- Category filter -->
      <div class="mb-8 flex flex-wrap justify-center gap-2">
        <button
          class="rounded-full px-4 py-2 text-sm font-medium border-none cursor-pointer transition-colors"
          :class="activeCategory === 'all' ? 'bg-fulala-red text-white' : 'bg-surface text-soy-brown'"
          @click="activeCategory = 'all'"
        >{{ locale.t("gallery.all") }}</button>
        <button
          v-for="cat in data?.categories ?? []"
          :key="cat.name"
          class="rounded-full px-4 py-2 text-sm font-medium border-none cursor-pointer capitalize transition-colors"
          :class="activeCategory === cat.name ? 'bg-fulala-red text-white' : 'bg-surface text-soy-brown'"
          @click="activeCategory = cat.name"
        >{{ cat.name }}</button>
      </div>

      <!-- Masonry grid -->
      <div class="columns-1 gap-4 sm:columns-2 lg:columns-3 xl:columns-4">
        <button
          v-for="(item, index) in filtered"
          :key="item.id"
          class="mb-4 block w-full break-inside-avoid overflow-hidden rounded-xl shadow-md transition-all hover:shadow-xl hover:scale-[1.02] border-none cursor-pointer bg-surface"
          @click="openLightbox(item, index)"
        >
          <img :src="item.url" :alt="item.title ?? 'Gallery image'" class="w-full object-cover" loading="lazy" />
          <div v-if="item.title" class="p-3">
            <p class="text-sm font-medium m-0 text-soy-brown">{{ item.title }}</p>
          </div>
        </button>
      </div>

      <div v-if="filtered.length === 0" class="py-16 text-center">
        <p class="text-lg text-soy-brown/70">{{ locale.t("gallery.empty") }}</p>
      </div>
    </div>
  </main>

  <!-- Lightbox -->
  <div
    v-if="lightboxItem"
    class="fixed inset-0 z-50 flex items-center justify-center p-4"
    style="background: rgba(0,0,0,0.9);"
    role="dialog"
    aria-modal="true"
    @click="closeLightbox"
  >
    <button class="absolute right-4 top-4 rounded-full p-2 text-white border-none cursor-pointer" style="background: rgba(255,255,255,0.1);" @click="closeLightbox">✕</button>
    <button class="absolute left-4 top-1/2 -translate-y-1/2 rounded-full p-3 text-white border-none cursor-pointer" style="background: rgba(255,255,255,0.1);" @click.stop="prev">‹</button>
    <button class="absolute right-4 top-1/2 -translate-y-1/2 rounded-full p-3 text-white border-none cursor-pointer" style="background: rgba(255,255,255,0.1);" @click.stop="next">›</button>

    <div class="max-h-[90vh] max-w-[90vw]" @click.stop>
      <img :src="lightboxItem.url" :alt="lightboxItem.title ?? 'Gallery image'" class="max-h-[90vh] max-w-[90vw] rounded-lg object-contain" />
      <p v-if="lightboxItem.title" class="mt-4 text-center text-white">{{ lightboxItem.title }}</p>
    </div>

    <div class="absolute bottom-4 left-1/2 -translate-x-1/2 text-sm text-white/70">
      {{ lightboxIndex + 1 }} / {{ filtered.length }}
    </div>
  </div>
</template>
