<script setup lang="ts">
// ============================================================================
// Admin media library — browse all managed image assets. Faithful port of the
// reference admin/media (shared MediaPage surface). Links to gallery manager.
// ============================================================================
import { useAuth } from "~/composables/useAuth.ts";
import { useLocale } from "~/composables/useLocale.ts";

definePageMeta({ layout: "admin" });
const auth = useAuth();
const locale = useLocale();
const router = useRouter();

onMounted(async () => { await auth.fetchMe(); if (!auth.isAuthenticated.value) router.push("/admin/login"); });

interface GalleryImage { id: string; title: string | null; category: string; url: string }

const { data } = await useFetch<GalleryImage[]>("/api/admin/media");
const images = computed(() => data.value ?? []);
const selected = ref<Set<string>>(new Set());

function toggle(id: string) {
  const next = new Set(selected.value);
  next.has(id) ? next.delete(id) : next.add(id);
  selected.value = next;
}
</script>

<template>
  <div class="p-6">
    <div class="flex items-center justify-between mb-6">
      <div>
        <h2 class="text-lg font-semibold m-0" style="color: #2C2C2C;">{{ locale.t("admin.media") }}</h2>
        <p class="text-sm mt-1 m-0" style="color: #6B6B6B;">All managed image assets · <a href="/admin/gallery" class="no-underline" style="color: #2563eb;">Manage gallery →</a></p>
      </div>
      <span class="text-sm" style="color: #6B6B6B;">{{ images.length }} assets</span>
    </div>

    <div class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
      <button
        v-for="img in images"
        :key="img.id"
        class="relative rounded-xl overflow-hidden border-2 cursor-pointer transition-all"
        :style="selected.has(img.id) ? 'border-color: var(--color-fulala-red);' : 'border-color: transparent;'"
        @click="toggle(img.id)"
      >
        <img :src="img.url" :alt="img.title ?? ''" class="w-full h-24 object-cover" />
        <div v-if="selected.has(img.id)" class="absolute inset-0 flex items-center justify-center" style="background: rgba(232,54,54,0.25);">
          <span class="text-white text-lg">✓</span>
        </div>
      </button>
    </div>

    <p v-if="images.length === 0" class="text-sm text-center py-8" style="color: #6B6B6B;">No assets. Add images from the gallery manager.</p>
  </div>
</template>
