import { beforeEach, describe, expect, it, vi } from "vitest";

const sendEmail = vi.fn(async (message: unknown) => ({ ok: true as const, message }));
vi.mock("@/lib/email", () => ({ sendEmail: (message: unknown) => sendEmail(message) }));
// Paystack is never called for real: verify and refund are mocks.
const paystackVerify = vi.fn();
const paystackRefund = vi.fn();
vi.mock("@/lib/payments/paystack", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/payments/paystack")>()),
  paystackVerify: (reference: string) => paystackVerify(reference),
  paystackRefund: (reference: string) => paystackRefund(reference),
}));

const { confirmPaystackReference, fulfillSuccessfulPayment, paidAmountMatches } = await import("@/lib/payments/fulfill");

type Row = Record<string, unknown> & { id: number };

/** In-memory Payload with a Postgres-like pool, so the claim UPDATE is atomic per call. */
function fakePayload(seed: { payments: Row[]; cohorts?: Row[]; members?: Row[] }) {
  const tables: Record<string, Row[]> = {
    payments: seed.payments,
    cohorts: seed.cohorts ?? [],
    members: seed.members ?? [{ id: 7, email: "member@example.com", name: "Ama" }],
    enrollments: [],
  };
  let nextId = 100;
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
  const payload = {
    find: vi.fn(async ({ collection, where }: { collection: string; where?: Record<string, unknown> }) => ({
      docs: tables[collection].filter((row) => matches(row, where)).map((row) => ({ ...row })),
    })),
    findByID: vi.fn(async ({ collection, id }: { collection: string; id: unknown }) => {
      const row = tables[collection].find((r) => String(r.id) === String(id));
      if (!row) throw new Error("not found");
      return { ...row };
    }),
    create: vi.fn(async ({ collection, data }: { collection: string; data: Record<string, unknown> }) => {
      const row = { id: nextId++, ...data };
      tables[collection].push(row);
      return { ...row };
    }),
    update: vi.fn(async ({ collection, id, data }: { collection: string; id: unknown; data: Record<string, unknown> }) => {
      const row = tables[collection].find((r) => String(r.id) === String(id))!;
      Object.assign(row, data);
      return { ...row };
    }),
    count: vi.fn(async () => ({ totalDocs: 0 })),
    db: {
      pool: {
        query: vi.fn(async (text: string, values: unknown[]) => {
          const row = tables.payments.find((r) => String(r.id) === String(values[0]));
          if (text.includes("SET \"status\" = 'success'") && row?.status === "initialized") {
            row.status = "success";
            return { rows: [{ id: row.id }] };
          }
          if (text.includes("SET \"status\" = 'initialized'") && row?.status === "success") {
            row.status = "initialized";
            return { rows: [{ id: row.id }] };
          }
          return { rows: [] };
        }),
      },
    },
  };
  return { payload, tables };
}

const cohortPayment = (): Row => ({
  id: 1,
  kind: "cohort",
  status: "initialized",
  member: 7,
  cohort: 3,
  amount: 150000,
  currency: "GHS",
  paystackReference: "coh_ref",
});

beforeEach(() => {
  sendEmail.mockClear();
  paystackVerify.mockReset();
  paystackRefund.mockReset();
});

describe("fulfillSuccessfulPayment", () => {
  it("is a no-op when the payment is already success", async () => {
    const { payload } = fakePayload({ payments: [{ ...cohortPayment(), status: "success" }] });
    const result = await fulfillSuccessfulPayment(payload as never, "coh_ref");
    expect(result).toMatchObject({ ok: true, already: true });
    expect(payload.create).not.toHaveBeenCalled();
  });

  it("returns not found when the reference is unknown", async () => {
    const { payload } = fakePayload({ payments: [] });
    expect(await fulfillSuccessfulPayment(payload as never, "missing")).toEqual({ ok: false, reason: "payment_not_found" });
  });

  it("enrolls the member in the cohort, links the payment and emails a receipt", async () => {
    const { payload, tables } = fakePayload({
      payments: [cohortPayment()],
      cohorts: [{ id: 3, name: "January 2027 cohort", startsAt: "2027-01-10T00:00:00.000Z" }],
    });
    const result = await fulfillSuccessfulPayment(payload as never, "coh_ref", { paid: { amount: 150000, currency: "GHS" } });
    expect(result).toMatchObject({ ok: true, kind: "cohort" });
    expect(tables.enrollments).toHaveLength(1);
    expect(tables.enrollments[0]).toMatchObject({
      member: 7,
      offering: "cohort",
      cohort: 3,
      payment: 1,
      source: "paystack",
      externalReference: "coh_ref",
      status: "active",
    });
    expect(tables.payments[0]).toMatchObject({ status: "success", enrollment: tables.enrollments[0].id });
    expect(sendEmail).toHaveBeenCalledTimes(1);
    expect(sendEmail.mock.calls[0][0]).toMatchObject({ to: "member@example.com" });
  });

  it("enrolls a One-on-One payment without a cohort", async () => {
    const { payload, tables } = fakePayload({
      payments: [{ id: 2, kind: "one-on-one", status: "initialized", member: 7, amount: 90000, currency: "GHS", paystackReference: "one_ref" }],
    });
    const result = await fulfillSuccessfulPayment(payload as never, "one_ref");
    expect(result).toMatchObject({ ok: true, kind: "one-on-one" });
    expect(tables.enrollments[0]).toMatchObject({ offering: "one-on-one", payment: 2, source: "paystack" });
    expect(tables.enrollments[0].cohort).toBeUndefined();
  });

  it("refuses to deliver when Paystack's amount differs from the stored amount", async () => {
    const { payload, tables } = fakePayload({ payments: [cohortPayment()], cohorts: [{ id: 3, name: "C" }] });
    const result = await fulfillSuccessfulPayment(payload as never, "coh_ref", { paid: { amount: 100, currency: "GHS" } });
    expect(result).toEqual({ ok: false, reason: "amount_mismatch" });
    expect(tables.enrollments).toHaveLength(0);
    expect(tables.payments[0].status).toBe("needs_refund");
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("refuses a currency mismatch too", () => {
    expect(paidAmountMatches({ amount: 500, currency: "GHS" }, { amount: 500, currency: "NGN" })).toBe(false);
    expect(paidAmountMatches({ amount: 500, currency: "GHS" }, { amount: 500, currency: "ghs" })).toBe(true);
  });

  it("delivers once when verify and the webhook race on the same reference", async () => {
    const { payload, tables } = fakePayload({ payments: [cohortPayment()], cohorts: [{ id: 3, name: "C" }] });
    const paid = { amount: 150000, currency: "GHS" };
    const results = await Promise.all([
      fulfillSuccessfulPayment(payload as never, "coh_ref", { paid }),
      fulfillSuccessfulPayment(payload as never, "coh_ref", { paid }),
    ]);
    expect(results.filter((r) => "already" in r && r.already)).toHaveLength(1);
    expect(tables.enrollments).toHaveLength(1);
    expect(sendEmail).toHaveBeenCalledTimes(1);
  });

  it("releases the claim when delivery throws, so a retry can deliver", async () => {
    const { payload, tables } = fakePayload({ payments: [cohortPayment()], cohorts: [] });
    await expect(fulfillSuccessfulPayment(payload as never, "coh_ref")).rejects.toThrow();
    expect(tables.payments[0].status).toBe("initialized");
  });
});

describe("confirmPaystackReference", () => {
  it("does not deliver when Paystack says the charge failed", async () => {
    const { payload, tables } = fakePayload({ payments: [cohortPayment()], cohorts: [{ id: 3, name: "C" }] });
    paystackVerify.mockResolvedValue({ status: "failed", amount: 150000, currency: "GHS" });
    expect(await confirmPaystackReference(payload as never, "coh_ref")).toMatchObject({ ok: false, reason: "not_successful" });
    expect(tables.enrollments).toHaveLength(0);
  });

  it("passes Paystack's verified amount through to the mismatch check", async () => {
    const { payload, tables } = fakePayload({ payments: [cohortPayment()], cohorts: [{ id: 3, name: "C" }] });
    paystackVerify.mockResolvedValue({ status: "success", amount: 1, currency: "GHS" });
    expect(await confirmPaystackReference(payload as never, "coh_ref")).toEqual({ ok: false, reason: "amount_mismatch" });
    expect(tables.enrollments).toHaveLength(0);
  });
});
