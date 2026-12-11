import { sql } from "@payloadcms/db-postgres";
import type { Payload } from "payload";
import { SEAT_HOLDING_ENROLLMENT_STATUSES } from "@/lib/programs/next-open-cohort";

export type CohortSeatStore = {
  begin(): Promise<string | null>;
  commit(txId: string): Promise<void>;
  rollback(txId: string): Promise<void>;
  /** Lock the cohort row for this transaction and return its seat count, or null if missing. */
  lockCohort(txId: string, cohortId: number): Promise<number | null>;
  /** Enrollments of this cohort that hold a seat (active or paused). */
  seatsTaken(txId: string, cohortId: number): Promise<number>;
};

type TxCapableDb = {
  beginTransaction?: () => Promise<number | string | null>;
  commitTransaction?: (id: number | string) => Promise<void>;
  rollbackTransaction?: (id: number | string) => Promise<void>;
  sessions?: Record<string, { db: { execute: (query: unknown) => Promise<unknown> } }>;
};

function rowsOf(result: unknown): Array<Record<string, unknown>> {
  if (Array.isArray(result)) return result as Array<Record<string, unknown>>;
  const rows = (result as { rows?: unknown })?.rows;
  return Array.isArray(rows) ? (rows as Array<Record<string, unknown>>) : [];
}

/** Postgres-backed store using Payload transactions. Null when the adapter has no transactions. */
export function payloadCohortSeatStore(payload: Payload): CohortSeatStore | null {
  const adapter = payload.db as unknown as TxCapableDb;
  if (!adapter.beginTransaction || !adapter.commitTransaction || !adapter.rollbackTransaction) return null;
  const tx = (txId: string) => {
    const session = adapter.sessions?.[txId]?.db;
    if (!session) throw new Error("Cohort seat transaction is not open.");
    return session;
  };
  return {
    begin: async () => {
      const id = await adapter.beginTransaction!();
      return id == null ? null : String(id);
    },
    commit: (txId) => adapter.commitTransaction!(txId),
    rollback: (txId) => adapter.rollbackTransaction!(txId),
    lockCohort: async (txId, cohortId) => {
      const rows = rowsOf(await tx(txId).execute(sql`SELECT "seats" FROM "cohorts" WHERE "id" = ${cohortId} FOR UPDATE`));
      return rows[0] ? Number(rows[0].seats ?? 0) : null;
    },
    seatsTaken: async (txId, cohortId) => {
      const statuses = sql.join(SEAT_HOLDING_ENROLLMENT_STATUSES.map((s) => sql`${s}`), sql`, `);
      const rows = rowsOf(
        await tx(txId).execute(
          sql`SELECT COUNT(*)::int AS taken FROM "enrollments" WHERE "cohort_id" = ${cohortId} AND "status"::text IN (${statuses})`,
        ),
      );
      return Number(rows[0]?.taken ?? 0);
    },
  };
}

export type SeatOutcome<T> =
  | { status: "enrolled"; value: T }
  | { status: "seat_unavailable" }
  | { status: "no_lock" };

/**
 * Run `insert` only if the cohort still has a free seat, while holding a row
 * lock on the cohort, so two payments finishing at once cannot both take the
 * last seat. The insert runs inside the same transaction.
 */
export async function withCohortSeat<T>(
  store: CohortSeatStore | null,
  cohortId: number,
  insert: (txId: string) => Promise<T>,
): Promise<SeatOutcome<T>> {
  if (!store) return { status: "no_lock" };
  const txId = await store.begin();
  if (!txId) return { status: "no_lock" };
  try {
    const seats = await store.lockCohort(txId, cohortId);
    if (seats == null) throw new Error("Cohort not found.");
    const taken = await store.seatsTaken(txId, cohortId);
    if (taken >= seats) {
      await store.rollback(txId);
      return { status: "seat_unavailable" };
    }
    const value = await insert(txId);
    await store.commit(txId);
    return { status: "enrolled", value };
  } catch (error) {
    await store.rollback(txId).catch(() => undefined);
    throw error;
  }
}

