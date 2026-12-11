import { sql } from "@payloadcms/db-postgres";
import type { Payload } from "payload";

/**
 * Serializes checkout per member and item. Two requests for the same key (a
 * double click, two tabs) queue on a Postgres advisory lock held for the length
 * of one transaction, so the second sees the payment the first created.
 */
export type CheckoutLockStore = {
  begin(): Promise<string | null>;
  commit(txId: string): Promise<void>;
  rollback(txId: string): Promise<void>;
  /** Block until this transaction owns the lock for `key`. Released on commit or rollback. */
  lock(txId: string, key: string): Promise<void>;
};

type TxCapableDb = {
  beginTransaction?: () => Promise<number | string | null>;
  commitTransaction?: (id: number | string) => Promise<void>;
  rollbackTransaction?: (id: number | string) => Promise<void>;
  sessions?: Record<string, { db: { execute: (query: unknown) => Promise<unknown> } }>;
};

/** Postgres-backed lock store through Payload transactions. Null when the adapter has none. */
export function payloadCheckoutLockStore(payload: Payload): CheckoutLockStore | null {
  const adapter = payload.db as unknown as TxCapableDb;
  if (!adapter.beginTransaction || !adapter.commitTransaction || !adapter.rollbackTransaction) return null;
  return {
    begin: async () => {
      const id = await adapter.beginTransaction!();
      return id == null ? null : String(id);
    },
    commit: (txId) => adapter.commitTransaction!(txId),
    rollback: (txId) => adapter.rollbackTransaction!(txId),
    lock: async (txId, key) => {
      const session = adapter.sessions?.[txId]?.db;
      if (!session) throw new Error("Checkout lock transaction is not open.");
      await session.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`);
    },
  };
}

/**
 * Run `fn` while holding the lock for `key`. `txId` is the open transaction
 * (pass it as `req: { transactionID }` so reads and writes share the lock's
 * connection), or null when the adapter has no transactions.
 */
export async function withCheckoutLock<T>(
  store: CheckoutLockStore | null,
  key: string,
  fn: (txId: string | null) => Promise<T>,
): Promise<T> {
  if (!store) return fn(null);
  const txId = await store.begin();
  if (!txId) return fn(null);
  try {
    await store.lock(txId, key);
    const value = await fn(txId);
    await store.commit(txId);
    return value;
  } catch (error) {
    await store.rollback(txId).catch(() => undefined);
    throw error;
  }
}
