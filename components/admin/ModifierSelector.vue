<script setup lang="ts">
// ============================================================================
// ModifierSelector — bottom sheet rendering an item's option groups (required
// groups first) and blocking add-to-order until every required group is picked.
// Faithful port of the reference ModifierSelector.svelte. Works off the Nuxt
// MenuItem.optionGroups model (OptionGroup[]), self-contained validation so
// "the button enabled" and "the server accepts" can never disagree.
// ============================================================================
import { ref, computed } from "vue";
import type { MenuItem, OptionGroup, OrderLineOption } from "~/utils/types.ts";
import { useLocale } from "~/composables/useLocale.ts";

const props = defineProps<{ item: MenuItem; isOpen: boolean }>();
const emit = defineEmits<{ close: []; addToOrder: [payload: { item: MenuItem; quantity: number; options: OrderLineOption[] }] }>();

const locale = useLocale();
const quantity = ref(1);
// group key → picked value (single) or values (multi)
const selections = ref<Record<string, string | string[]>>({});

const groups = computed(() => {
  const list = props.item.optionGroups ?? [];
  return [...list].sort((a, b) => Number(b.required) - Number(a.required));
});

// --- validation ----------------------------------------------------------
function groupStatus(g: OptionGroup): "ok" | "missing" {
  const sel = selections.value[g.key];
  if (g.multi) return Array.isArray(sel) && sel.length > 0 ? "ok" : "missing";
  return typeof sel === "string" && sel !== "" ? "ok" : "missing";
}

const missingGroups = computed(() => groups.value.filter((g) => g.required && groupStatus(g) === "missing"));
const canAdd = computed(() => missingGroups.value.length === 0);

// --- picking -------------------------------------------------------------
function pickSingle(key: string, value: string) {
  selections.value = { ...selections.value, [key]: selections.value[key] === value ? "" : value };
}
function toggleMulti(key: string, value: string) {
  const current = Array.isArray(selections.value[key]) ? (selections.value[key] as string[]) : [];
  selections.value = {
    ...selections.value,
    [key]: current.includes(value) ? current.filter((v) => v !== value) : [...current, value],
  };
}
function isPicked(key: string, value: string): boolean {
  const sel = selections.value[key];
  return Array.isArray(sel) ? sel.includes(value) : sel === value;
}

function labelForGroup(g: OptionGroup): string {
  return g.label ?? g.key.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase());
}

function handleClose() {
  emit("close");
}

function handleAddToOrder() {
  if (!canAdd.value) return;
  const options: OrderLineOption[] = [];
  for (const g of groups.value) {
    const sel = selections.value[g.key];
    if (g.multi && Array.isArray(sel)) {
      for (const v of sel) options.push({ groupKey: g.key, value: v });
    } else if (typeof sel === "string" && sel !== "") {
      options.push({ groupKey: g.key, value: sel });
    }
  }
  emit("addToOrder", { item: props.item, quantity: quantity.value, options });
  quantity.value = 1;
  selections.value = {};
}

const totalPrice = computed(() => props.item.price * quantity.value);
</script>

<template>
  <div v-if="isOpen" class="mod-backdrop" @click="handleClose">
    <div class="mod-sheet" role="dialog" aria-modal="true" @click.stop>
      <button class="mod-close" aria-label="Close" @click="handleClose">&times;</button>

      <header class="mod-header">
        <h2>{{ item.name }}</h2>
        <p v-if="item.description" class="mod-desc">{{ item.description }}</p>
      </header>

      <div class="mod-body">
        <div v-for="group in groups" :key="group.key" class="mod-section">
          <h3>
            {{ labelForGroup(group) }}
            <span v-if="group.required" class="mod-required">{{ locale.t("admin.modRequired") }}</span>
          </h3>
          <div class="mod-options">
            <button
              v-for="value in group.values"
              :key="value"
              class="mod-option"
              :class="{ selected: isPicked(group.key, value) }"
              @click="group.multi ? toggleMulti(group.key, value) : pickSingle(group.key, value)"
            >
              <span>{{ value }}</span>
            </button>
          </div>
        </div>
        <p v-if="groups.length === 0" class="mod-noopts">No options for this item.</p>
      </div>

      <footer class="mod-footer">
        <div class="mod-qty">
          <button class="qty-btn" :disabled="quantity <= 1" @click="quantity = Math.max(1, quantity - 1)">−</button>
          <span class="qty-value">{{ quantity }}</span>
          <button class="qty-btn" @click="quantity += 1">+</button>
        </div>
        <button class="mod-add" :disabled="!canAdd" @click="handleAddToOrder">
          <span v-if="canAdd">{{ locale.t("admin.modAddToOrder") }}</span>
          <span v-else>{{ locale.t("admin.modChoose").replace("{missing}", missingGroups.map(labelForGroup).join(", ")) }}</span>
          <span class="mod-total">{{ locale.money(totalPrice) }}</span>
        </button>
      </footer>
    </div>
  </div>
</template>

<style scoped>
.mod-backdrop { position: fixed; inset: 0; background: rgba(0,0,0,0.5); display: flex; align-items: flex-end; justify-content: center; z-index: 1000; padding: 1rem; }
.mod-sheet { background: #fff; border-radius: 12px 12px 0 0; max-width: 500px; width: 100%; max-height: 90vh; overflow-y: auto; position: relative; animation: slideUp 0.2s ease; }
@keyframes slideUp { from { transform: translateY(100%); } to { transform: translateY(0); } }
@media (min-width: 600px) { .mod-backdrop { align-items: center; } .mod-sheet { border-radius: 12px; } }
.mod-close { position: absolute; top: 0.75rem; right: 0.75rem; width: 32px; height: 32px; border: none; background: rgba(0,0,0,0.08); border-radius: 50%; font-size: 20px; cursor: pointer; display: flex; align-items: center; justify-content: center; color: #525252; }
.mod-header { padding: 1rem; border-bottom: 1px solid #E8E8E4; }
.mod-header h2 { font-size: 1.15rem; font-weight: 600; margin: 0; padding-right: 32px; color: #2c2c2c; }
.mod-desc { font-size: 0.85rem; color: #6b6b6b; margin: 0.25rem 0 0; }
.mod-body { padding: 1rem; }
.mod-section { margin-bottom: 1rem; }
.mod-section h3 { font-size: 0.8rem; font-weight: 600; color: #2c2c2c; margin: 0 0 0.4rem; text-transform: uppercase; letter-spacing: 0.04em; }
.mod-required { font-size: 0.7rem; font-weight: 600; color: var(--color-fulala-red, #c45a3b); background: color-mix(in srgb, var(--color-fulala-red, #c45a3b) 10%, transparent); border-radius: 999px; padding: 1px 8px; margin-left: 0.4rem; text-transform: none; letter-spacing: 0; }
.mod-options { display: flex; flex-wrap: wrap; gap: 0.4rem; }
.mod-option { display: flex; align-items: center; gap: 0.3rem; padding: 0.4rem 0.65rem; border: 2px solid #E8E8E4; border-radius: 8px; background: #fff; cursor: pointer; font-size: 0.85rem; transition: all 0.12s ease; }
.mod-option:hover { border-color: var(--color-fulala-red, #c45a3b); }
.mod-option.selected { border-color: var(--color-fulala-red, #c45a3b); background: color-mix(in srgb, var(--color-fulala-red, #c45a3b) 10%, transparent); }
.mod-noopts { color: #6b6b6b; font-size: 0.85rem; }
.mod-footer { padding: 1rem; border-top: 1px solid #E8E8E4; display: flex; gap: 1rem; align-items: center; }
.mod-qty { display: flex; align-items: center; gap: 0.4rem; background: #f4f4f2; border-radius: 8px; padding: 0.2rem; }
.qty-btn { width: 34px; height: 34px; border: none; background: #fff; border-radius: 6px; font-size: 18px; font-weight: 700; cursor: pointer; color: #2c2c2c; }
.qty-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.qty-value { min-width: 30px; text-align: center; font-weight: 600; }
.mod-add { flex: 1; display: flex; justify-content: space-between; align-items: center; padding: 0.65rem 0.85rem; background: #2c2c2c; color: #fff; border: none; border-radius: 8px; font-size: 0.95rem; font-weight: 600; cursor: pointer; }
.mod-add:disabled { opacity: 0.5; cursor: not-allowed; }
.mod-total { font-weight: 700; }
</style>
