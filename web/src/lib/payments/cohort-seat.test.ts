import { beforeEach, describe, expect, it, vi } from "vitest";

const sendEmail = vi.fn(async (message: unknown) => ({ ok: true as const, message }));
vi.mock("@/lib/email", () => ({ sendEmail: (message: unknown) => sendEmail(message) }));
const paystackRefund = vi.fn();
vi.mock("@/lib/payments/paystack", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/payments/paystack")>()),
  paystackRefund: (reference: string) => paystackRefund(reference),
}));

type CohortSeatStore = import("@/lib/payments/cohort-seat").CohortSeatStore;
const { withCohortSeat } = await import("@/lib/payments/cohort-seat");
const { fulfillSuccessfulPayment } = await import("@/lib/payments/fulfill");

type Row = Record<string, unknown> & { id: number };

/**
 * In-memory stand-in for Postgres: transactions take a per-cohort mutex that
 * models `SELECT ... FOR UPDATE`, and inserts only become visible on commit.
 */
function fakeDb(seats: number) {
  const committed: Row[] = [];
  const pending = new Map<string, Row[]>();
  const payments: Row[] = [
    { id: 1, kind: "cohort", status: "initialized", member: 7, cohort: 3, amount: 150000, currency: "GHS", paystackReference: "coh_a" },
    { id: 2, kind: "cohort", status: "initialized", member: 8, cohort: 3, amount: 150000, currency: "GHS", paystackReference: "coh_b" },
  ];
  let nextId = 100;
  let txSeq = 0;
  const locks = new Map<number, Promise<void>>();
  const held = new Map<string, () => void>();

  const store: CohortSeatStore = {
    begin: async () => `tx${++txSeq}`,
    lockCohort: async (txId, cohortId) => {
      const previous = locks.get(cohortId) ?? Promise.resolve();
      let release!: () => void;
      locks.set(cohortId, new Promise<void>((r) => (release = r)));
      await previous;
      held.set(txId, release);
      return seats;
    },
    seatsTaken: async (txId) => {
      // Yield so an unlocked implementation would interleave here.
      await new Promise((r) => setTimeout(r, 5));
      return committed.length + (pending.get(txId)?.length ?? 0);
    },
    commit: async (txId) => {
      committed.push(...(pending.get(txId) ?? []));
      pending.delete(txId);
      held.get(txId)?.();
      held.delete(txId);
    },
    rollback: async (txId) => {
      pending.delete(txId);
      held.get(txId)?.();
      held.delete(txId);
    },
  };

  const matches = (row: Row, where: Record<string, unknown> | undefined): boolean => {
    if (!where) return true;
    if (Array.isArray(where.and)) return where.and.every((w) => matches(row, w as Record<string, unknown>));
    return Object.entries(where).every(([field, cond]) => {
      const c = cond as { equals?: unknown; in?: unknown[] };
      if ("equals" in c) return String(row[field]) === String(c.equals);
      if ("in" in c) return (c.in ?? []).includes(row[field]);
      return true;
    });
  };
  const allEnrollments = (txId?: string) => [...committed, ...(txId ? pending.get(txId) ?? [] : [])];

  const payload = {
    find: vi.fn(async ({ collection, where, req }: { collection: string; where?: Record<string, unknown>; req?: { transactionID?: string } }) => {
      const rows = collection === "payments" ? payments : allEnrollments(req?.transactionID);
      return { docs: rows.filter((row) => matches(row, where)).map((row) => ({ ...row })) };
    }),
    findByID: vi.fn(async ({ collection, id }: { collection: string; id: unknown }) => {
      if (collection === "cohorts") return { id: 3, name: "January cohort", seats };
      if (collection === "members") return { id, email: `member${id}@example.com`, name: "Member" };
      if (collection === "payments") return { ...payments.find((r) => String(r.id) === String(id))! };
      throw new Error("not found");
    }),
    create: vi.fn(async ({ data, req }: { data: Record<string, unknown>; req?: { transactionID?: string } }) => {
      const row = { id: nextId++, ...data };
      if (req?.transactionID) pending.set(req.transactionID, [...(pending.get(req.transactionID) ?? []), row]);
      else committed.push(row);
      return { ...row };
    }),
    update: vi.fn(async ({ collection, id, data }: { collection: string; id: unknown; data: Record<string, unknown> }) => {
      const row = (collection === "payments" ? payments : committed).find((r) => String(r.id) === String(id))!;
      Object.assign(row, data);
      return { ...row };
    }),
    count: vi.fn(async () => ({ totalDocs: 0 })),
  };
  return { store, payload, payments, enrollments: committed };
}

beforeEach(() => {
  sendEmail.mockClear();
  paystackRefund.mockReset();
});

describe("withCohortSeat", () => {
  it("lets only one of two concurrent inserts take the last seat", async () => {
    const { store, payload } = fakeDb(1);
    const inserted: string[] = [];
    // Each insert records one enrollment, visible to later seat counts once committed.
    const results = await Promise.all(
      ["a", "b"].map((name) =>
        withCohortSeat(store, 3, async (txId) => {
          inserted.push(name);
          await payload.create({ data: { member: name }, req: { transactionID: txId } });
          return name;
        }),
      ),
    );
    expect(results.map((r) => r.status).sort()).toEqual(["enrolled", "seat_unavailable"]);
    expect(inserted).toHaveLength(1);
  });

  it("rolls back and rethrows when the insert fails", async () => {
    const { store } = fakeDb(1);
    const rollback = vi.spyOn(store, "rollback");
    await expect(withCohortSeat(store, 3, async () => Promise.reject(new Error("boom")))).rejects.toThrow("boom");
    expect(rollback).toHaveBeenCalledTimes(1);
  });
});

describe("cohort payment delivery under a seat race", () => {
  it("enrolls exactly one of two payments for the last seat and flags the other needs_refund", async () => {
    const { store, payload, payments, enrollments } = fakeDb(1);
    const results = await Promise.all([
      fulfillSuccessfulPayment(payload as never, "coh_a", { paid: { amount: 150000, currency: "GHS" }, seatStore: store }),
      fulfillSuccessfulPayment(payload as never, "coh_b", { paid: { amount: 150000, currency: "GHS" }, seatStore: store }),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok && "reason" in r && r.reason === "seat_unavailable")).toHaveLength(1);
    expect(enrollments).toHaveLength(1);
    const statuses = payments.map((p) => p.status).sort();
    expect(statuses).toEqual(["needs_refund", "success"]);
    const flagged = payments.find((p) => p.status === "needs_refund")!;
    expect(flagged.metadata).toMatchObject({ seatUnavailable: true });
    expect(sendEmail).toHaveBeenCalledTimes(1);
    // Flagged for staff, not auto-refunded.
    expect(paystackRefund).not.toHaveBeenCalled();
  });

  it("links a member who already holds a seat even when the cohort is full", async () => {
    const { store, payload, payments, enrollments } = fakeDb(1);
    enrollments.push({ id: 50, member: 7, cohort: 3, status: "active" });
    const result = await fulfillSuccessfulPayment(payload as never, "coh_a", { seatStore: store });
    expect(result).toMatchObject({ ok: true, kind: "cohort" });
    expect(enrollments).toHaveLength(1);
    expect(payments[0]).toMatchObject({ status: "success", enrollment: 50 });
  });
});
