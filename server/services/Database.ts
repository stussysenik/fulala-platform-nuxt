// ============================================================================
// Database service — an Effect wrapper over the synchronous db.ts repositories.
//
// Why wrap sync SQLite in Effect at all?
//  1. Composability. db.ts functions throw strings; here they become typed
//     Effects (NotFoundError / DbError) that chain with PaymentService and each
//     other via Effect.gen instead of try/catch pyramids.
//  2. Testability. In tests you provide DatabaseTestLive with in-memory data
//     instead of touching the real SQLite file.
//  3. Uniformity. Every service in the app speaks Effect — same error handling,
//     same dependency injection, same runtime.
//
// The underlying calls are still synchronous (node:sqlite DatabaseSync); we
// just wrap the throwing ones in Effect.try so failures are values, not
// exceptions. Keep this module thin — it's a facade, all the real SQL lives in
// db.ts and must stay there.
// ============================================================================

import { Context, Effect, Layer } from 'effect'
import type { Category, GameProfile, MenuItem, Order } from '~/utils/types.ts'
import * as db from '../utils/db.ts'
import { DbError, NotFoundError } from './errors.ts'

// --- service interface ------------------------------------------------------
// Only the operations the order/payment flow (and its tests) actually need.
// Extend this as more routes convert to Effect — don't boil the ocean.

export interface Database {
  readonly _tag: 'Database'
  readonly getMenuItem: (id: string) => Effect.Effect<MenuItem, NotFoundError | DbError>
  readonly getOrder: (id: string) => Effect.Effect<Order, NotFoundError | DbError>
  readonly insertOrder: (order: Order) => Effect.Effect<void, DbError>
  readonly updateOrderStatus: (id: string, status: string) => Effect.Effect<void, DbError>
  readonly getTableSession: (token: string) => Effect.Effect<{ id: string } | undefined, DbError>
  readonly dayKeyNow: () => Effect.Effect<string, DbError>
  readonly nextOrderNumber: (dayKey: string, storeId: string) => Effect.Effect<number, DbError>
  readonly getLedgerHead: (orderId: string) => Effect.Effect<string, DbError>
  readonly setLedgerHead: (orderId: string, hash: string) => Effect.Effect<void, DbError>
  readonly getGameProfile: (id: string) => Effect.Effect<GameProfile | undefined, DbError>
  readonly upsertGameProfile: (profile: GameProfile) => Effect.Effect<void, DbError>
  readonly listCategories: () => Effect.Effect<Category[], DbError>
  readonly listMenuItems: (activeOnly?: boolean) => Effect.Effect<MenuItem[], DbError>
}

export const Database = Context.Tag('Database')<Database, Database>()

// --- helpers ----------------------------------------------------------------

function tryDb<T>(f: () => T): Effect.Effect<T, DbError> {
  return Effect.try({
    try: f,
    catch: cause =>
      new DbError({ message: cause instanceof Error ? cause.message : String(cause), cause }),
  })
}

/** Wrap a query that returns undefined when absent — turn undefined into a typed
 *  NotFoundError so callers handle "missing" exhaustively. */
function tryFind<T extends { id?: string }>(
  f: () => T | undefined,
  entity: string,
  id?: string,
): Effect.Effect<T, NotFoundError | DbError> {
  return Effect.try({
    try: f,
    catch: cause =>
      new DbError({ message: cause instanceof Error ? cause.message : String(cause), cause }),
  }).pipe(
    Effect.flatMap(row =>
      row ? Effect.succeed(row) : Effect.fail(new NotFoundError({ entity, id })),
    ),
  )
}

// --- Live implementation (wraps the real db.ts) -----------------------------

const databaseLive: Database = {
  _tag: 'Database',
  getMenuItem: id => tryFind(() => db.getMenuItem(id), 'MenuItem', id),
  getOrder: id => tryFind(() => db.getOrder(id), 'Order', id),
  insertOrder: order => tryDb(() => db.insertOrder(order)),
  updateOrderStatus: (id, status) => tryDb(() => db.updateOrderStatus(id, status)),
  getTableSession: token => tryDb(() => db.getTableSession(token)),
  dayKeyNow: () => tryDb(() => db.dayKeyNow()),
  nextOrderNumber: (dayKey, storeId) => tryDb(() => db.nextOrderNumber(dayKey, storeId)),
  getLedgerHead: orderId => tryDb(() => db.getLedgerHead(orderId)),
  setLedgerHead: (orderId, hash) => tryDb(() => db.setLedgerHead(orderId, hash)),
  getGameProfile: id => tryDb(() => db.getGameProfile(id)),
  upsertGameProfile: profile => tryDb(() => db.upsertGameProfile(profile)),
  listCategories: () => tryDb(() => db.listCategories()),
  listMenuItems: (activeOnly?: boolean) => tryDb(() => db.listMenuItems(activeOnly)),
}

export const DatabaseLive: Layer.Layer<Database> = Layer.succeed(Database, databaseLive)
