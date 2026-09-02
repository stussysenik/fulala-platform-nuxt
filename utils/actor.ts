/* ===========================================================================
   Actor & Game Mechanics Model
   ---------------------------------------------------------------------------
   Every "human" in the system is an Actor. Actors have roles, capabilities,
   and interact with Products, Orders, and each other through Actions.

   ACTOR TREE (hierarchy of who can do what):
     ┌──────────────────────────────────────────────────┐
     │ Owner                                            │
     │  ├─ Manager (multi-store ops, procurement)       │
     │  │   ├─ Kitchen (prep, timing, quality)          │
     │  │   └─ Waiter (guest-facing, orders, seating)   │
     │  └─ Guest (browse, order, review, game)          │
     └──────────────────────────────────────────────────┘

   Each Actor sees a different "view" of the same product tree:
     • Guest sees: menu → dish → price → add to order
     • Waiter sees: menu → dish → availability → table → order → kitchen
     • Kitchen sees: ticket → dish → prep time → station → ready
     • Manager sees: inventory → cost → demand → procurement decision

   The "routed product" reflects these views — same data, different tree per actor.
   =========================================================================== */

// --- Actor identity ---
export type ActorRole = 'owner' | 'manager' | 'kitchen' | 'waiter' | 'guest';

export interface Actor {
  id: string;
  role: ActorRole;
  name: string;
  storeId: string;        // Which store they belong to
  capabilities: Capability[];
}

// --- Capabilities (what an actor CAN do) ---
export type Capability =
  | 'menu:read' | 'menu:write' | 'menu:delete'
  | 'order:read' | 'order:write' | 'order:refund'
  | 'kitchen:read' | 'kitchen:write'
  | 'inventory:read' | 'inventory:write'
  | 'procurement:read' | 'procurement:write'
  | 'store:read' | 'store:write'
  | 'staff:read' | 'staff:write'
  | 'analytics:read'
  | 'game:play';

// --- Role → Capabilities mapping ---
export const ROLE_CAPABILITIES: Record<ActorRole, Capability[]> = {
  owner: [
    'menu:read', 'menu:write', 'menu:delete',
    'order:read', 'order:write', 'order:refund',
    'kitchen:read', 'kitchen:write',
    'inventory:read', 'inventory:write',
    'procurement:read', 'procurement:write',
    'store:read', 'store:write',
    'staff:read', 'staff:write',
    'analytics:read',
    'game:play',
  ],
  manager: [
    'menu:read', 'menu:write',
    'order:read', 'order:write', 'order:refund',
    'kitchen:read',
    'inventory:read', 'inventory:write',
    'procurement:read', 'procurement:write',
    'store:read',
    'staff:read',
    'analytics:read',
    'game:play',
  ],
  kitchen: [
    'menu:read',
    'order:read',
    'kitchen:read', 'kitchen:write',
    'inventory:read',
    'game:play',
  ],
  waiter: [
    'menu:read',
    'order:read', 'order:write',
    'kitchen:read',
    'store:read',
    'game:play',
  ],
  guest: [
    'menu:read',
    'order:read', 'order:write',
    'game:play',
  ],
};

// --- Product Tree Node — the "routed product" ---
// Same product, different views per actor
export interface ProductNode {
  id: string;
  name: string;
  price: number;
  available: boolean;
  // Guest view
  description?: string;
  imageUrl?: string;
  // Staff view
  categoryName?: string;
  prepTimeMs?: number;
  station?: string;
  // Manager view
  cost?: number;           // Ingredient cost
  margin?: number;         // profit margin
  demandScore?: number;    // 0-100 popularity
  inventoryCount?: number; // stock remaining
  supplierId?: string;
  // Tree structure
  children?: ProductNode[];
}

// --- Game Mechanics: Actor interactions ---
export interface Interaction {
  id: string;
  actorId: string;
  actorRole: ActorRole;
  action: InteractionAction;
  targetId: string;     // What they interacted with (product, order, etc.)
  targetRole?: ActorRole; // If interacting with another actor
  storeId: string;
  at: number;
  outcome?: InteractionOutcome;
}

export type InteractionAction =
  | 'view'           // Looked at a product
  | 'add_to_order'   // Guest/Waiter added item
  | 'place_order'    // Order submitted
  | 'start_prep'     // Kitchen began preparing
  | 'complete_prep'   // Kitchen finished
  | 'serve'          // Waiter delivered
  | 'restock'        // Inventory replenished
  | 'procure'        // Manager ordered supplies
  | 'toggle_avail'   // Manager changed availability
  | 'review';        // Guest left feedback

export interface InteractionOutcome {
  success: boolean;
  xpDelta?: number;
  levelUp?: boolean;
  achievementId?: string;
  message?: string;
}

// --- Multi-Store ---
export interface Store {
  id: string;
  name: string;
  slug: string;
  address?: string;
  phone?: string;
  timezone: string;
  currency: string;
  isActive: boolean;
  settings: StoreSettings;
  createdAt: number;
  updatedAt: number;
}

export interface StoreSettings {
  logoUrl: string;
  primaryColor: string;
  accentColor: string;
  // Per-store feature flags
  features: {
    ordering: boolean;
    reservations: boolean;
    gameMechanics: boolean;
    kitchenDisplay: boolean;
    multiLanguage: boolean;
  };
}

// --- Procurement (actor: manager) ---
export interface ProcurementDecision {
  id: string;
  storeId: string;
  actorId: string;       // Manager who decided
  supplierId: string;
  items: ProcurementItem[];
  status: 'draft' | 'ordered' | 'received' | 'cancelled';
  totalCost: number;
  expectedAt?: number;
  createdAt: number;
}

export interface ProcurementItem {
  menuItemId?: string;
  name: string;
  quantity: number;
  unit: string;
  unitCost: number;
}
