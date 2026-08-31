<script setup lang="ts">
// ============================================================================
// Admin menu manager — full CRUD for dishes and categories. Powered by
// useMenuStore. This is the kindergarten teacher's attendance sheet: every
// meal accounted for, every change synced to the database.
// ============================================================================
import { useAuth } from "~/composables/useAuth.ts";
import { useLocale } from "~/composables/useLocale.ts";
import { useMenuStore } from "~/composables/useMenuStore.ts";
import type { Category, MenuItem, Locale } from "~/utils/types.ts";

definePageMeta({ layout: "admin" });

const auth = useAuth();
const locale = useLocale();
const router = useRouter();
const menu = useMenuStore();

onMounted(async () => {
  await auth.fetchMe();
  if (!auth.isAuthenticated.value) router.push("/admin/login");
  await menu.load();
});

const previewLocale = ref<Locale>("en");

function localizedName(item: MenuItem): string {
  if (previewLocale.value === "cs" && item.nameLocal) return item.nameLocal;
  if (previewLocale.value === "zh" && item.nameChinese) return item.nameChinese;
  if (previewLocale.value === "de" && item.nameGerman) return item.nameGerman;
  return item.name;
}

// --- Item create/edit modal ---
const showItemModal = ref(false);
const editingItem = ref<MenuItem | null>(null);
const itemForm = ref({
  name: "", nameLocal: "", nameChinese: "", nameGerman: "", description: "",
  price: 0, categoryId: "", quantity: "", signatureEmoji: "", imageUrl: "",
  isAvailable: true, isFeatured: false, isSweet: false, isGlutenFree: false,
});

function openCreateItem() {
  editingItem.value = null;
  itemForm.value = {
    name: "", nameLocal: "", nameChinese: "", nameGerman: "", description: "",
    price: 0, categoryId: menu.categories.value[0]?.id ?? "", quantity: "",
    signatureEmoji: "", imageUrl: "", isAvailable: true, isFeatured: false, isSweet: false, isGlutenFree: false,
  };
  showItemModal.value = true;
}

function openEditItem(item: MenuItem) {
  editingItem.value = item;
  itemForm.value = {
    name: item.name, nameLocal: item.nameLocal ?? "", nameChinese: item.nameChinese ?? "", nameGerman: item.nameGerman ?? "",
    description: item.description ?? "", price: item.price, categoryId: item.categoryId,
    quantity: item.quantity ?? "", signatureEmoji: item.signatureEmoji ?? "", imageUrl: item.imageUrl ?? "",
    isAvailable: item.isAvailable, isFeatured: !!item.isFeatured, isSweet: !!item.isSweet, isGlutenFree: !!item.isGlutenFree,
  };
  showItemModal.value = true;
}

async function saveItem() {
  const f = itemForm.value;
  if (!f.name || !f.categoryId) return;
  const payload = {
    name: f.name, nameLocal: f.nameLocal || undefined, nameChinese: f.nameChinese || undefined, nameGerman: f.nameGerman || undefined,
    description: f.description || undefined, price: f.price, categoryId: f.categoryId,
    quantity: f.quantity || undefined, signatureEmoji: f.signatureEmoji || undefined,
    imageUrl: f.imageUrl || undefined,
    isAvailable: f.isAvailable, isFeatured: f.isFeatured, isSweet: f.isSweet, isGlutenFree: f.isGlutenFree,
  };
  if (editingItem.value) {
    await menu.updateItem(editingItem.value.id, payload);
  } else {
    await menu.createItem(payload);
  }
  showItemModal.value = false;
}

async function confirmArchive(item: MenuItem) {
  if (confirm(`Archive "${item.name}"? It will disappear from menus but stay in the database.`)) {
    await menu.archiveItem(item.id);
  }
}

// --- Category create/edit modal ---
const showCatModal = ref(false);
const editingCat = ref<Category | null>(null);
const catForm = ref({ name: "", displayName: "", displayNameLocal: "", subtitle: "" });

function openCreateCategory() {
  editingCat.value = null;
  catForm.value = { name: "", displayName: "", displayNameLocal: "", subtitle: "" };
  showCatModal.value = true;
}

function openEditCategory(cat: Category) {
  editingCat.value = cat;
  catForm.value = {
    name: cat.name, displayName: cat.displayName,
    displayNameLocal: cat.displayNameLocal ?? "", subtitle: cat.subtitle ?? "",
  };
  showCatModal.value = true;
}

async function saveCategory() {
  const f = catForm.value;
  if (!f.name || !f.displayName) return;
  if (editingCat.value) {
    await menu.updateCategory(editingCat.value.id, {
      name: f.name, displayName: f.displayName,
      displayNameLocal: f.displayNameLocal || undefined, subtitle: f.subtitle || undefined,
    });
  } else {
    await menu.createCategory({
      name: f.name, displayName: f.displayName,
      displayNameLocal: f.displayNameLocal || undefined, subtitle: f.subtitle || undefined,
      sortOrder: menu.categories.value.length,
    });
  }
  showCatModal.value = false;
}
</script>

<template>
  <div class="p-6">
    <!-- Header -->
    <div class="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div>
        <h1 class="text-xl font-bold" style="color: #2C2C2C;">Menu Manager</h1>
        <p class="text-sm mt-0.5" style="color: #6B6B6B;">
          {{ menu.stats.value.total }} items across {{ menu.stats.value.categories }} categories
          · {{ menu.stats.value.available }} available
        </p>
      </div>
      <div class="flex gap-2">
        <div class="lang-toggle">
          <button
            v-for="l in ['en', 'cs', 'zh', 'de'] as Locale[]"
            :key="l"
            class="lang-btn"
            :class="{ active: previewLocale === l }"
            @click="previewLocale = l"
          >
            {{ l.toUpperCase() }}
          </button>
        </div>
        <button class="btn-secondary" @click="openCreateCategory">+ Category</button>
        <button class="btn-primary" @click="openCreateItem">+ New dish</button>
      </div>
    </div>

    <!-- Preview bar -->
    <div class="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 rounded-xl" style="background: #fff; border: 1px solid #E8E8E4;">
      <p class="text-sm font-medium" style="color: #525252;">This menu feeds both the display view and the order page.</p>
      <div class="flex gap-2">
        <a href="/menu" target="_blank" class="btn-ghost">👁️ Display</a>
        <a href="/order" target="_blank" class="btn-ghost-dark">🛒 Order</a>
      </div>
    </div>

    <!-- Categories + items -->
    <div class="space-y-5">
      <div v-for="group in menu.itemsByCategory.value" :key="group.category.id">
        <div class="cat-header">
          <div class="cat-title-row">
            <h2 class="cat-name">{{ group.category.displayName }}</h2>
            <span v-if="group.category.displayNameLocal" class="cat-name-local">{{ group.category.displayNameLocal }}</span>
            <span class="cat-count">{{ group.items.length }}</span>
          </div>
          <button class="btn-xs" @click="openEditCategory(group.category)">Edit</button>
        </div>
        <div class="items-list">
          <div
            v-for="(item, idx) in group.items"
            :key="item.id"
            class="item-row"
            :class="{ unavailable: !item.isAvailable }"
          >
            <div class="item-reorder">
              <button
                class="reorder-btn"
                :disabled="idx === 0"
                :title="'Move up'"
                @click="menu.moveItem(item.id, -1)"
              >
                ▲
              </button>
              <button
                class="reorder-btn"
                :disabled="idx === group.items.length - 1"
                :title="'Move down'"
                @click="menu.moveItem(item.id, 1)"
              >
                ▼
              </button>
            </div>
            <div class="item-image-wrap">
              <img
                v-if="item.imageUrl"
                :src="item.imageUrl"
                :alt="item.name"
                class="item-image"
              />
              <div v-else class="item-image-placeholder">
                {{ item.signatureEmoji || "🍜" }}
              </div>
            </div>
            <div class="item-info">
              <div class="item-name">
                {{ localizedName(item) }}
                <span v-if="previewLocale === 'en' && item.nameChinese" class="item-chinese">{{ item.nameChinese }}</span>
                <span v-if="previewLocale === 'en' && item.nameLocal" class="item-local">{{ item.nameLocal }}</span>
                <span v-if="previewLocale === 'en' && item.nameGerman" class="item-local">{{ item.nameGerman }}</span>
              </div>
              <div class="item-meta">
                <span v-if="item.quantity">{{ item.quantity }}</span>
                <span class="item-price">{{ locale.money(item.price) }}</span>
                <span v-if="item.isFeatured" class="badge badge-feat">★</span>
                <span v-if="item.isSweet" class="badge">🍰</span>
                <span v-if="item.isGlutenFree" class="badge">GF</span>
              </div>
            </div>
            <div class="item-actions">
              <button
                class="item-toggle"
                :class="{ off: !item.isAvailable }"
                :title="item.isAvailable ? 'Click to disable' : 'Click to enable'"
                @click="menu.toggleAvailable(item.id)"
              >
                {{ item.isAvailable ? "✓" : "✗" }}
              </button>
              <button class="btn-sm" @click="openEditItem(item)">Edit</button>
              <button class="btn-sm btn-danger" @click="confirmArchive(item)">🗑</button>
            </div>
          </div>
          <div v-if="group.items.length === 0" class="items-empty">
            No items in this category.
          </div>
        </div>
      </div>
    </div>

    <!-- ── Item create/edit modal ── -->
    <div v-if="showItemModal" class="modal-overlay" @click="showItemModal = false">
      <div class="modal-card" @click.stop>
        <h3 class="modal-title">{{ editingItem ? "Edit dish" : "New dish" }}</h3>
        <div class="modal-body">
          <div class="form-row">
            <label class="form-label">Name *</label>
            <input v-model="itemForm.name" class="form-input" placeholder="Shrimp Har Gow Dumplings" />
          </div>
          <div class="form-row form-row-2">
            <div>
              <label class="form-label">Czech name</label>
              <input v-model="itemForm.nameLocal" class="form-input" placeholder="Krevetové knedlíčky" />
            </div>
            <div>
              <label class="form-label">Chinese name</label>
              <input v-model="itemForm.nameChinese" class="form-input" placeholder="虾饺" />
            </div>
          </div>
          <div class="form-row">
            <label class="form-label">German name</label>
            <input v-model="itemForm.nameGerman" class="form-input" placeholder="Garnelen-Dumplings" />
          </div>
          <div class="form-row">
            <label class="form-label">Description</label>
            <input v-model="itemForm.description" class="form-input" placeholder="Crystal shrimp dumplings" />
          </div>
          <div class="form-row form-row-2">
            <div>
              <label class="form-label">Price (CZK) *</label>
              <input v-model.number="itemForm.price" type="number" class="form-input" />
            </div>
            <div>
              <label class="form-label">Category *</label>
              <select v-model="itemForm.categoryId" class="form-input">
                <option v-for="c in menu.categories.value" :key="c.id" :value="c.id">{{ c.displayName }}</option>
              </select>
            </div>
          </div>
          <div class="form-row form-row-2">
            <div>
              <label class="form-label">Quantity</label>
              <input v-model="itemForm.quantity" class="form-input" placeholder="6ks" />
            </div>
            <div>
              <label class="form-label">Emoji</label>
              <input v-model="itemForm.signatureEmoji" class="form-input" placeholder="🦐" />
            </div>
          </div>
          <div class="form-row">
            <label class="form-label">Image URL</label>
            <input v-model="itemForm.imageUrl" class="form-input" placeholder="/food/shrimp-dumplings.webp" />
            <div v-if="itemForm.imageUrl" class="form-image-preview">
              <img :src="itemForm.imageUrl" alt="Preview" />
            </div>
          </div>
          <div class="form-row">
            <label class="form-label">Flags</label>
            <div class="form-flags">
              <label class="form-flag"><input v-model="itemForm.isAvailable" type="checkbox" /> Available</label>
              <label class="form-flag"><input v-model="itemForm.isFeatured" type="checkbox" /> Featured</label>
              <label class="form-flag"><input v-model="itemForm.isSweet" type="checkbox" /> Sweet</label>
              <label class="form-flag"><input v-model="itemForm.isGlutenFree" type="checkbox" /> Gluten-free</label>
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn-secondary" @click="showItemModal = false">Cancel</button>
          <button class="btn-primary" :disabled="!itemForm.name || !itemForm.categoryId" @click="saveItem">
            {{ editingItem ? "Save changes" : "Create dish" }}
          </button>
        </div>
      </div>
    </div>

    <!-- ── Category create/edit modal ── -->
    <div v-if="showCatModal" class="modal-overlay" @click="showCatModal = false">
      <div class="modal-card modal-sm" @click.stop>
        <h3 class="modal-title">{{ editingCat ? "Edit category" : "New category" }}</h3>
        <div class="modal-body">
          <div class="form-row">
            <label class="form-label">Slug *</label>
            <input v-model="catForm.name" class="form-input" placeholder="noodle-soups" />
          </div>
          <div class="form-row">
            <label class="form-label">Display name *</label>
            <input v-model="catForm.displayName" class="form-input" placeholder="NOODLE SOUPS" />
          </div>
          <div class="form-row">
            <label class="form-label">Czech name</label>
            <input v-model="catForm.displayNameLocal" class="form-input" placeholder="POLÉVKY S NUDLEMI" />
          </div>
          <div class="form-row">
            <label class="form-label">Subtitle</label>
            <input v-model="catForm.subtitle" class="form-input" placeholder="Mains / Hlavní jídla" />
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn-secondary" @click="showCatModal = false">Cancel</button>
          <button class="btn-primary" :disabled="!catForm.name || !catForm.displayName" @click="saveCategory">
            {{ editingCat ? "Save changes" : "Create category" }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* ── Language toggle ── */
.lang-toggle {
  display: flex;
  border: 1px solid #E8E8E4;
  border-radius: 0.5rem;
  overflow: hidden;
}
.lang-btn {
  padding: 0.45rem 0.7rem;
  border: none;
  background: #fff;
  font-size: 0.7rem;
  font-weight: 600;
  color: #9ca3af;
  cursor: pointer;
  transition: all 0.15s ease;
}
.lang-btn + .lang-btn {
  border-left: 1px solid #E8E8E4;
}
.lang-btn:hover {
  background: #FAFAF8;
  color: #525252;
}
.lang-btn.active {
  background: var(--color-fulala-red);
  color: #fff;
}

/* ── Buttons ── */
.btn-primary {
  padding: 0.5rem 1rem;
  background: var(--color-fulala-red);
  color: #fff;
  border: none;
  border-radius: 0.5rem;
  font-size: 0.82rem;
  font-weight: 600;
  cursor: pointer;
  transition: opacity 0.15s ease;
}
.btn-primary:hover { opacity: 0.9; }
.btn-primary:disabled { opacity: 0.4; cursor: not-allowed; }

.btn-secondary {
  padding: 0.5rem 1rem;
  background: #FAFAF8;
  color: #525252;
  border: 1px solid #E8E8E4;
  border-radius: 0.5rem;
  font-size: 0.82rem;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s ease;
}
.btn-secondary:hover { border-color: #2C2C2C; color: #2C2C2C; }

.btn-ghost {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.4rem 0.75rem;
  background: #FAFAF8;
  border: 1px solid #E8E8E4;
  border-radius: 0.5rem;
  font-size: 0.8rem;
  color: #525252;
  text-decoration: none;
  transition: all 0.15s ease;
}
.btn-ghost:hover { border-color: #2563eb; color: #2563eb; }

.btn-ghost-dark {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.4rem 0.75rem;
  background: #2C2C2C;
  color: #fff;
  border-radius: 0.5rem;
  font-size: 0.8rem;
  text-decoration: none;
  transition: opacity 0.15s ease;
}
.btn-ghost-dark:hover { opacity: 0.85; }

.btn-sm {
  padding: 0.25rem 0.625rem;
  border: 1px solid #E8E8E4;
  border-radius: 0.25rem;
  background: #fff;
  font-size: 0.75rem;
  cursor: pointer;
  color: #2C2C2C;
  transition: all 0.15s ease;
}
.btn-sm:hover { background: #FAFAF8; }
.btn-danger:hover { border-color: #E83636; color: #E83636; }

.btn-xs {
  padding: 0.2rem 0.5rem;
  border: 1px solid #E8E8E4;
  border-radius: 0.25rem;
  background: transparent;
  font-size: 0.68rem;
  cursor: pointer;
  color: #6B6B6B;
  transition: all 0.15s ease;
}
.btn-xs:hover { border-color: #2C2C2C; color: #2C2C2C; }

/* ── Category header ── */
.cat-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 0.5rem;
  border-bottom: 2px solid var(--color-fulala-red);
  margin-bottom: 0.75rem;
}
.cat-title-row {
  display: flex;
  align-items: baseline;
  gap: 0.6rem;
}
.cat-name {
  font-size: 1.05rem;
  font-weight: 700;
  color: #2C2C2C;
  margin: 0;
}
.cat-name-local {
  font-size: 0.7rem;
  color: #9ca3af;
  font-weight: 400;
}
.cat-count {
  font-size: 0.65rem;
  color: #9ca3af;
  background: #FAFAF8;
  padding: 0.1rem 0.45rem;
  border-radius: 999px;
}

/* ── Reorder buttons ── */
.item-reorder {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  flex-shrink: 0;
}
.reorder-btn {
  width: 1.4rem;
  height: 1.1rem;
  border: 1px solid #E8E8E4;
  border-radius: 0.2rem;
  background: #fff;
  font-size: 0.5rem;
  color: #9ca3af;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.1s ease;
  padding: 0;
  line-height: 1;
}
.reorder-btn:hover:not(:disabled) {
  background: #FAFAF8;
  border-color: #6B6B6B;
  color: #2C2C2C;
}
.reorder-btn:disabled {
  opacity: 0.25;
  cursor: not-allowed;
}

/* ── Item image ── */
.item-image-wrap {
  width: 2.8rem;
  height: 2.8rem;
  border-radius: 0.4rem;
  overflow: hidden;
  flex-shrink: 0;
  border: 1px solid #E8E8E4;
  background: #FAFAF8;
}
.item-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.item-image-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1.2rem;
  background: linear-gradient(135deg, #faf8f0 0%, #f0ece4 100%);
}

/* ── Item rows ── */
.items-list {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}
.item-row {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.65rem 0.75rem;
  background: #fff;
  border: 1px solid #E8E8E4;
  border-radius: 0.5rem;
  transition: all 0.15s ease;
}
.item-row:hover { border-color: #d1d5db; }
.item-row.unavailable { opacity: 0.5; }
.item-emoji {
  font-size: 1.1rem;
  width: 1.5rem;
  text-align: center;
  flex-shrink: 0;
}
.item-info { flex: 1; min-width: 0; }
.item-name {
  font-size: 0.85rem;
  font-weight: 600;
  color: #2C2C2C;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.item-chinese { font-weight: 400; color: #6B6B6B; margin-left: 0.35rem; }
.item-local { font-weight: 400; color: #9ca3af; font-size: 0.72rem; margin-left: 0.35rem; }
.item-meta {
  display: flex;
  gap: 0.5rem;
  align-items: center;
  font-size: 0.72rem;
  color: #6B6B6B;
  margin-top: 0.1rem;
}
.item-price { font-weight: 600; color: #2C2C2C; }
.badge {
  padding: 1px 5px;
  background: rgba(156, 163, 175, 0.12);
  border-radius: 6px;
  font-size: 0.65rem;
}
.badge-feat {
  background: rgba(232, 54, 54, 0.1);
  color: var(--color-fulala-red);
  font-weight: 600;
}
.item-actions { display: flex; gap: 0.35rem; flex-shrink: 0; align-items: center; }
.item-toggle {
  width: 1.65rem;
  height: 1.65rem;
  border-radius: 50%;
  border: 1px solid #16a34a;
  background: rgba(22, 163, 74, 0.08);
  color: #16a34a;
  font-size: 0.7rem;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s ease;
}
.item-toggle.off {
  border-color: #d1d5db;
  background: rgba(156, 163, 175, 0.08);
  color: #9ca3af;
}
.item-toggle:hover { transform: scale(1.1); }
.items-empty {
  padding: 0.75rem;
  font-size: 0.75rem;
  color: #9ca3af;
  text-align: center;
}

/* ── Modal ── */
.modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  background: rgba(0, 0, 0, 0.5);
}
.modal-card {
  width: 100%;
  max-width: 32rem;
  max-height: 90vh;
  overflow-y: auto;
  background: #fff;
  border-radius: 1rem;
  border: 1px solid #E8E8E4;
  box-shadow: 0 20px 60px -15px rgba(0, 0, 0, 0.2);
}
.modal-sm { max-width: 24rem; }
.modal-title {
  font-size: 1.1rem;
  font-weight: 700;
  color: #2C2C2C;
  padding: 1.25rem 1.5rem 0;
}
.modal-body {
  padding: 1rem 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}
.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 0.5rem;
  padding: 1rem 1.5rem;
  border-top: 1px solid #E8E8E4;
}

/* ── Form ── */
.form-row { display: flex; flex-direction: column; gap: 0.25rem; }
.form-row-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.75rem;
}
.form-label {
  font-size: 0.7rem;
  font-weight: 600;
  color: #6B6B6B;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}
.form-input {
  padding: 0.5rem 0.75rem;
  border: 1px solid #E8E8E4;
  border-radius: 0.4rem;
  font-size: 0.85rem;
  color: #2C2C2C;
  background: #fff;
  transition: border-color 0.15s ease;
}
.form-input:focus {
  outline: none;
  border-color: var(--color-fulala-red);
  box-shadow: 0 0 0 3px rgba(232, 54, 54, 0.08);
}
.form-flags {
  display: flex;
  gap: 1rem;
  flex-wrap: wrap;
}
.form-flag {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.8rem;
  color: #525252;
  cursor: pointer;
}
.form-flag input { accent-color: var(--color-fulala-red); }
.form-image-preview {
  margin-top: 0.5rem;
  width: 5rem;
  height: 5rem;
  border-radius: 0.5rem;
  overflow: hidden;
  border: 1px solid #E8E8E4;
}
.form-image-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
</style>
