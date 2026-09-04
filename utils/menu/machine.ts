// ============================================================================
// Menu builder state machine (XState v5).
//
// Owns the immutable CategoryGroup[] data lifecycle:
//   loading ──► ready ◄──► (mutations) ──► error (per-operation)
//
// Every mutation does an OPTIMISTIC local update (via the pure transitions),
// snapshots the previous state, then invokes the Effect.ts API layer. On
// success the optimistic state stands; on failure we ROLL BACK and surface a
// typed error via `context.lastError`. No silent catches, no empty states.
//
// Toggle/move targets are captured into context at optimistic-update time so
// the persist actor calls the correct specific endpoint deterministically.
// ============================================================================
import { createMachine, assign, fromPromise } from "xstate";
import type { Category, MenuItem } from "~/utils/types.ts";
import { Effect } from "effect";
import { describeErrorSafe } from "./errors.ts";
import type { CategoryGroup } from "./transitions.ts";
import {
  addCategory,
  addItem,
  moveCategory,
  moveItem,
  patchCategory,
  patchItem,
  reindexItems,
  reindexCategories,
  removeItem,
  withCategoryActive,
  withItemAvailable,
} from "./transitions.ts";
import * as api from "./api.ts";

// ---------------------------------------------------------------------------
// Context
// ---------------------------------------------------------------------------

export interface MenuMachineContext {
  groups: CategoryGroup[];
  /** Snapshot of groups before the last optimistic mutation — used to roll back. */
  previousGroups: CategoryGroup[];
  /** Last operation error, or null. Drives the inline error banner. */
  lastError: string | null;
  /** True while a save/create/delete mutation is in flight (disables buttons). */
  saving: boolean;

  // ── Captured targets for the in-flight persist ────────────────────────
  pendingItemId: string | null;
  pendingCatId: string | null;
  pendingItemToggle?: boolean;
  pendingCatToggle?: boolean;
}

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

export type MenuEvent =
  | { type: "RETRY" }
  | { type: "DISMISS_ERROR" }
  | { type: "MOVE_ITEM"; itemId: string; toCatId: string; toIndex: number }
  | { type: "MOVE_CATEGORY"; fromIndex: number; toIndex: number }
  | { type: "TOGGLE_CATEGORY"; catId: string }
  | { type: "TOGGLE_ITEM"; itemId: string }
  | { type: "QUICK_ADD"; name: string; price: number; catId: string }
  | { type: "SAVE_ITEM"; id: string; body: Record<string, unknown> }
  | { type: "DELETE_ITEM"; itemId: string }
  | { type: "CREATE_CATEGORY"; input: api.CategoryInput }
  | { type: "SAVE_CATEGORY"; id: string; body: Record<string, unknown> };

// ---------------------------------------------------------------------------
// Machine
// ---------------------------------------------------------------------------

export const menuMachine = createMachine(
  {
    id: "menuBuilder",
    initial: "loading",
    context: {
      groups: [],
      previousGroups: [],
      lastError: null,
      saving: false,
      pendingItemId: null,
      pendingCatId: null,
    } satisfies MenuMachineContext,
    types: {} as {
      context: MenuMachineContext;
      events: MenuEvent;
    },
    states: {
      // -------------------------------------------------------------------
      // LOADING — initial fetch
      // -------------------------------------------------------------------
      loading: {
        invoke: {
          src: "loadMenu",
          onDone: {
            target: "ready",
            actions: assign({
              groups: ({ event }) => event.output,
              lastError: null,
            }),
          },
          onError: {
            target: "loadError",
            actions: assign({ lastError: ({ event }) => describeErrorSafe(event.error) }),
          },
        },
      },

      // -------------------------------------------------------------------
      // LOAD ERROR — fetch failed; explicit message + RETRY (never empty)
      // -------------------------------------------------------------------
      loadError: {
        on: { RETRY: "loading" },
      },

      // -------------------------------------------------------------------
      // READY — data loaded; accept mutations
      // -------------------------------------------------------------------
      ready: {
        on: {
          DISMISS_ERROR: { actions: assign({ lastError: null }) },

          MOVE_ITEM: {
            actions: assign({
              previousGroups: ({ context }) => context.groups,
              groups: ({ context, event }) =>
                reindexItems(moveItem(context.groups, event.itemId, event.toCatId, event.toIndex)),
              lastError: null,
              pendingItemId: event.itemId,
              pendingCatId: null,
            }),
            target: "persistingItemOrder",
          },

          MOVE_CATEGORY: {
            actions: assign({
              previousGroups: ({ context }) => context.groups,
              groups: ({ context, event }) =>
                reindexCategories(moveCategory(context.groups, event.fromIndex, event.toIndex)),
              lastError: null,
              pendingCatId: null,
              pendingItemId: null,
            }),
            target: "persistingCategoryOrder",
          },

          TOGGLE_CATEGORY: {
            actions: assign({
              previousGroups: ({ context }) => context.groups,
              groups: ({ context, event }) => {
                const cur = context.groups.find((g) => g.category.id === event.catId);
                return withCategoryActive(context.groups, event.catId, !cur?.category.isActive ?? true);
              },
              lastError: null,
              pendingCatId: event.catId,
              pendingItemId: null,
              pendingCatToggle: ({ context, event }) =>
                context.groups.find((g) => g.category.id === event.catId)?.category.isActive,
            }),
            target: "persistingCategoryToggle",
          },

          TOGGLE_ITEM: {
            actions: assign({
              previousGroups: ({ context }) => context.groups,
              groups: ({ context, event }) => {
                const item = context.groups.flatMap((g) => g.items).find((i) => i.id === event.itemId);
                return withItemAvailable(context.groups, event.itemId, !item?.isAvailable ?? true);
              },
              lastError: null,
              pendingItemId: event.itemId,
              pendingCatId: null,
            }),
            target: "persistingItemToggle",
          },

          QUICK_ADD: { target: "creatingItem" },

          SAVE_ITEM: {
            actions: assign({
              previousGroups: ({ context }) => context.groups,
              groups: ({ context, event }) => patchItem(context.groups, event.id, event.body),
              lastError: null,
              saving: true,
              pendingItemId: event.id,
              pendingCatId: null,
            }),
            target: "persistingItemSave",
          },

          DELETE_ITEM: {
            actions: assign({
              previousGroups: ({ context }) => context.groups,
              groups: ({ context, event }) => removeItem(context.groups, event.itemId),
              lastError: null,
              saving: true,
              pendingItemId: event.itemId,
              pendingCatId: null,
            }),
            target: "persistingItemDelete",
          },

          CREATE_CATEGORY: { target: "creatingCategory" },

          SAVE_CATEGORY: {
            actions: assign({
              previousGroups: ({ context }) => context.groups,
              groups: ({ context, event }) => patchCategory(context.groups, event.id, event.body),
              lastError: null,
              saving: true,
              pendingCatId: event.id,
              pendingItemId: null,
            }),
            target: "persistingCategorySave",
          },
        },
      },

      // -------------------------------------------------------------------
      // PERSIST states — invoke one API effect, return to ready, rollback on error
      // -------------------------------------------------------------------

      persistingItemOrder: {
        invoke: {
          src: "persistItemOrder",
          input: ({ context }: { context: MenuMachineContext }) =>
            context.groups.flatMap((g) => g.items.map((i) => i.id)),
          onDone: { target: "ready", actions: assign({ lastError: null }) },
          onError: { target: "ready", actions: rollback() },
        },
      },

      persistingCategoryOrder: {
        invoke: {
          src: "persistCategoryOrder",
          input: ({ context }: { context: MenuMachineContext }) =>
            context.groups.map((g) => g.category.id),
          onDone: { target: "ready", actions: assign({ lastError: null }) },
          onError: { target: "ready", actions: rollback() },
        },
      },

      persistingCategoryToggle: {
        invoke: {
          src: "toggleCategoryActive",
          input: ({ context }: { context: MenuMachineContext }) => ({
            catId: context.pendingCatId!,
            isActive: context.pendingCatToggle ?? true,
          }),
          onDone: { target: "ready", actions: assign({ lastError: null }) },
          onError: { target: "ready", actions: rollback() },
        },
      },

      persistingItemToggle: {
        invoke: {
          src: "toggleItemAvailable",
          input: ({ context }: { context: MenuMachineContext }) => context.pendingItemId!,
          onDone: { target: "ready", actions: assign({ lastError: null }) },
          onError: { target: "ready", actions: rollback() },
        },
      },

      persistingItemSave: {
        invoke: {
          src: "patchItem",
          input: ({ event }: { event: Extract<MenuEvent, { type: "SAVE_ITEM" }> }) => ({
            id: event.id,
            body: event.body,
          }),
          onDone: { target: "ready", actions: assign({ lastError: null, saving: false }) },
          onError: { target: "ready", actions: [...rollback(), assign({ saving: false })] },
        },
      },

      persistingItemDelete: {
        invoke: {
          src: "deleteItem",
          input: ({ event }: { event: Extract<MenuEvent, { type: "DELETE_ITEM" }> }) => event.itemId,
          onDone: { target: "ready", actions: assign({ lastError: null, saving: false }) },
          onError: { target: "ready", actions: [...rollback(), assign({ saving: false })] },
        },
      },

      persistingCategorySave: {
        invoke: {
          src: "patchCategory",
          input: ({ event }: { event: Extract<MenuEvent, { type: "SAVE_CATEGORY" }> }) => ({
            id: event.id,
            body: event.body,
          }),
          onDone: { target: "ready", actions: assign({ lastError: null, saving: false }) },
          onError: { target: "ready", actions: [...rollback(), assign({ saving: false })] },
        },
      },

      creatingItem: {
        invoke: {
          src: "createItem",
          input: ({ event }: { event: Extract<MenuEvent, { type: "QUICK_ADD" }> }) => ({
            name: event.name,
            price: event.price,
            categoryId: event.catId,
          }),
          onDone: {
            target: "ready",
            actions: assign({
              groups: ({ context, event }) => addItem(context.groups, event.output),
              lastError: null,
            }),
          },
          onError: { target: "ready", actions: assign({ lastError: ({ event }) => describeErrorSafe(event.error) }) },
        },
      },

      creatingCategory: {
        invoke: {
          src: "createCategory",
          input: ({ event }: { event: Extract<MenuEvent, { type: "CREATE_CATEGORY" }> }) => event.input,
          onDone: {
            target: "ready",
            actions: assign({
              groups: ({ context, event }) => addCategory(context.groups, event.output),
              lastError: null,
            }),
          },
          onError: { target: "ready", actions: assign({ lastError: ({ event }) => describeErrorSafe(event.error) }) },
        },
      },
    },
  },
  {
    actors: {
      loadMenu: fromPromise(() => Effect.runPromise(api.loadMenu as never) as Promise<CategoryGroup[]>),

      persistItemOrder: fromPromise(({ input }: { input: string[] }) =>
        Effect.runPromise(api.persistItemOrder(input) as never) as Promise<{ ok: boolean }>,
      ),
      persistCategoryOrder: fromPromise(({ input }: { input: string[] }) =>
        Effect.runPromise(api.persistCategoryOrder(input) as never) as Promise<{ ok: boolean }>,
      ),
      toggleCategoryActive: fromPromise(({ input }: { input: { catId: string; isActive: boolean } }) =>
        Effect.runPromise(api.toggleCategoryActive(input.catId, input.isActive) as never) as Promise<{ ok: boolean }>,
      ),
      toggleItemAvailable: fromPromise(({ input }: { input: string }) =>
        Effect.runPromise(api.toggleItemAvailable(input) as never) as Promise<{ ok: boolean }>,
      ),
      patchItem: fromPromise(({ input }: { input: { id: string; body: Record<string, unknown> } }) =>
        Effect.runPromise(api.patchItem(input.id, input.body) as never) as Promise<{ ok: boolean }>,
      ),
      deleteItem: fromPromise(({ input }: { input: string }) =>
        Effect.runPromise(api.deleteItem(input) as never) as Promise<{ ok: boolean }>,
      ),
      patchCategory: fromPromise(({ input }: { input: { id: string; body: Record<string, unknown> } }) =>
        Effect.runPromise(api.patchCategory(input.id, input.body) as never) as Promise<{ ok: boolean }>,
      ),
      createItem: fromPromise(
        ({ input }: { input: { name: string; price: number; categoryId: string } }) =>
          Effect.runPromise(api.createItem(input) as never) as Promise<MenuItem>,
      ),
      createCategory: fromPromise(({ input }: { input: api.CategoryInput }) =>
        Effect.runPromise(api.createCategory(input) as never) as Promise<Category>,
      ),
    },
  },
);

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** assign() action bag that rolls context back to the pre-mutation snapshot. */
function rollback() {
  return assign({
    groups: ({ context }: { context: MenuMachineContext }) => context.previousGroups,
    lastError: ({ event }: { event: { error: unknown } }) => describeErrorSafe(event.error),
  });
}
