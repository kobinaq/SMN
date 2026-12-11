import { describe, expect, it, vi } from "vitest";
import { parseCheckoutRequest, PENDING_CHECKOUT_REUSE_MS, startCheckout, type CheckoutDeps } from "@/lib/payments/initialize";
import type { CheckoutLockStore } from "@/lib/payments/checkout-lock";

type Doc = Record<string, unknown>;

function deps(records: { cohorts?: Doc[]; courses?: Doc[]; events?: Doc[]; lms?: Doc[]; oneOnOne?: Doc; enrollments?: Doc[] }, over: Partial<CheckoutDeps> = {}) {
  const tables: Record<string, Doc[]> = {
    cohorts: records.cohorts ?? [],
    courses: records.courses ?? [],
    events: records.events ?? [],
    "lms-courses": records.lms ?? [],
    enrollments: records.enrollments ?? [],
    "event-registrations": [],
    payments: [],
  };
  // Paystack is mocked: no network call is ever made.
  const paystackInitialize = vi.fn(async (args: { reference: string }) => ({
    authorizationUrl: "https://checkout.paystack.test/abc",
    accessCode: "ac_1",
    reference: args.reference,
  }));
  const d: CheckoutDeps = {
    db: {
      find: vi.fn(async ({ collection }: Doc) => ({ docs: tables[String(collection)] })),
      findByID: vi.fn(async ({ collection, id }: Doc) => {
        const row = tables[String(collection)].find((r) => String(r.id) === String(id));
        if (!row) throw new Error("not found");
        return row;
      }),
      findGlobal: vi.fn(async () => records.oneOnOne ?? {}),
      create: vi.fn(async ({ collection, data }: Doc) => {
        const row = { id: 900, ...(data as Doc) };
        tables[String(collection)].push(row);
        return row;
      }),
      count: vi.fn(async () => ({ totalDocs: 0 })),
    },
    member: { id: 7, email: "member@example.com" },
    eventsOn: false,
    site: "https://preview.example",
    newReference: (prefix) => `${prefix}_test`,
    newTicketCode: () => "SMN-TEST",
    countConfirmedRegistrations: async () => 0,
    paystackInitialize,
    ...over,
  };
  return { d, tables, paystackInitialize };
}

const course = { id: 1, status: "published", amount: 200000, currency: "GHS" };
const openCohort = { id: 3, course: 1, status: "open", seats: 20, price: 150000, currency: "GHS" };

describe("parseCheckoutRequest", () => {
  it("keeps only the item type and id, dropping any client amount", () => {
    expect(parseCheckoutRequest({ itemType: "cohort", itemId: 3, amount: 1 })).toEqual({ itemType: "cohort", itemId: 3 });
  });
  it("maps the legacy event and course shapes", () => {
    expect(parseCheckoutRequest({ kind: "event", eventId: 5 })).toEqual({ itemType: "event", itemId: 5 });
    expect(parseCheckoutRequest({ kind: "course", courseId: "8" })).toEqual({ itemType: "course", itemId: "8" });
  });
  it("rejects unknown item types", () => {
    expect(parseCheckoutRequest({ itemType: "workshops", itemId: 1 })).toBeNull();
    expect(parseCheckoutRequest(null)).toBeNull();
  });
});

describe("startCheckout", () => {
  it("charges the server-side cohort price, not a client amount", async () => {
    const { d, tables, paystackInitialize } = deps({ cohorts: [openCohort], courses: [course] });
    const item = parseCheckoutRequest({ itemType: "cohort", itemId: 3, amount: 100 })!;
    const result = await startCheckout(item, d);
    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({ ok: true, authorizationUrl: "https://checkout.paystack.test/abc", reference: "coh_test" });
    expect(paystackInitialize).toHaveBeenCalledWith(expect.objectContaining({ amount: 150000, currency: "GHS" }));
    expect(tables.payments[0]).toMatchObject({ kind: "cohort", cohort: 3, member: 7, amount: 150000, status: "initialized", paystackReference: "coh_test" });
  });

  it("falls back to the course default price when the cohort has none", async () => {
    const { d, paystackInitialize } = deps({ cohorts: [{ ...openCohort, price: null }], courses: [course] });
    await startCheckout({ itemType: "cohort", itemId: 3 }, d);
    expect(paystackInitialize).toHaveBeenCalledWith(expect.objectContaining({ amount: 200000 }));
  });

  it.each([
    ["a draft cohort", { ...openCohort, status: "draft" }, course],
    ["a free cohort", { ...openCohort, price: 0 }, course],
    ["an unpriced cohort of an unpriced course", { ...openCohort, price: null }, { ...course, amount: null }],
    ["a cohort of an unpublished course", openCohort, { ...course, status: "coming-soon" }],
  ])("refuses %s without calling Paystack", async (_label, cohort, parent) => {
    const { d, paystackInitialize, tables } = deps({ cohorts: [cohort], courses: [parent] });
    const result = await startCheckout({ itemType: "cohort", itemId: 3 }, d);
    expect(result.status).toBe(400);
    expect(paystackInitialize).not.toHaveBeenCalled();
    expect(tables.payments).toHaveLength(0);
  });

  it("refuses a full cohort", async () => {
    const { d, paystackInitialize } = deps({ cohorts: [{ ...openCohort, seats: 2 }], courses: [course] });
    (d.db.count as ReturnType<typeof vi.fn>).mockResolvedValue({ totalDocs: 2 });
    expect((await startCheckout({ itemType: "cohort", itemId: 3 }, d)).status).toBe(400);
    expect(paystackInitialize).not.toHaveBeenCalled();
  });

  it("refuses a second purchase of a cohort the member is already in", async () => {
    const { d } = deps({ cohorts: [openCohort], courses: [course], enrollments: [{ id: 1, status: "active" }] });
    expect((await startCheckout({ itemType: "cohort", itemId: 3 }, d)).status).toBe(409);
  });

  it("sells One-on-One at the global price", async () => {
    const { d, tables, paystackInitialize } = deps({ oneOnOne: { price: 90000, currency: "GHS" } });
    const result = await startCheckout({ itemType: "one-on-one" }, d);
    expect(result.status).toBe(200);
    expect(paystackInitialize).toHaveBeenCalledWith(expect.objectContaining({ amount: 90000 }));
    expect(tables.payments[0]).toMatchObject({ kind: "one-on-one", amount: 90000 });
    expect(tables.payments[0].cohort).toBeUndefined();
  });

  it("refuses unpriced One-on-One", async () => {
    const { d, paystackInitialize } = deps({ oneOnOne: { price: null } });
    expect((await startCheckout({ itemType: "one-on-one" }, d)).status).toBe(400);
    expect(paystackInitialize).not.toHaveBeenCalled();
  });

  it("returns 404 for any event while the Events flag is off", async () => {
    const event = { id: 5, status: "published", pricing: "paid", amount: 5000, currency: "GHS" };
    const { d, paystackInitialize } = deps({ events: [event] });
    expect((await startCheckout({ itemType: "event", itemId: 5 }, d)).status).toBe(404);
    expect(paystackInitialize).not.toHaveBeenCalled();
  });

  it("sells a paid event with the flag on and holds a pending registration", async () => {
    const event = { id: 5, status: "published", pricing: "paid", amount: 5000, currency: "GHS" };
    const { d, tables } = deps({ events: [event] }, { eventsOn: true });
    const result = await startCheckout({ itemType: "event", itemId: 5 }, d);
    expect(result.status).toBe(200);
    expect(tables["event-registrations"][0]).toMatchObject({ status: "pending_payment", paystackReference: "evt_test" });
    expect(tables.payments[0]).toMatchObject({ kind: "event", event: 5, amount: 5000, eventRegistration: 900 });
  });

  it("refuses a free event", async () => {
    const { d } = deps({ events: [{ id: 5, status: "published", pricing: "free", amount: 0 }] }, { eventsOn: true });
    expect((await startCheckout({ itemType: "event", itemId: 5 }, d)).status).toBe(400);
  });

  it("returns 404 for a missing item", async () => {
    const { d } = deps({});
    expect((await startCheckout({ itemType: "cohort", itemId: 404 }, d)).status).toBe(404);
  });
});

/** In-process stand-in for the Postgres advisory lock: one holder per key at a time. */
function fakeLock(): CheckoutLockStore {
  const tails = new Map<string, Promise<void>>();
  const releases = new Map<string, () => void>();
  const keys = new Map<string, string>();
  let next = 0;
  return {
    begin: async () => String(++next),
    lock: async (txId, key) => {
      const previous = tails.get(key) ?? Promise.resolve();
      let release!: () => void;
      tails.set(key, new Promise<void>((resolve) => (release = resolve)));
      keys.set(txId, key);
      releases.set(txId, release);
      await previous;
    },
    commit: async (txId) => releases.get(txId)?.(),
    rollback: async (txId) => releases.get(txId)?.(),
  };
}

describe("startCheckout idempotency", () => {
  const NOW = Date.parse("2026-12-11T10:00:00.000Z");
  const slowDeps = (over: Partial<CheckoutDeps> = {}) => {
    const made = deps({ cohorts: [openCohort], courses: [course] }, { now: () => NOW, lock: fakeLock(), ...over });
    // The new row is stamped like Payload does, and Paystack takes a moment to answer.
    const create = made.d.db.create;
    made.d.db.create = vi.fn(async (args) => {
      const row = await create(args);
      if (args.collection === "payments") (row as Doc).createdAt = new Date(NOW).toISOString();
      return row;
    });
    let refs = 0;
    made.d.newReference = (prefix) => `${prefix}_${++refs}`;
    made.d.paystackInitialize = vi.fn(async (args: { reference: string }) => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      return { authorizationUrl: `https://checkout.paystack.test/${args.reference}`, accessCode: `ac_${args.reference}`, reference: args.reference };
    });
    return made;
  };
  const item = { itemType: "cohort", itemId: 3 } as const;

  it("returns the same Paystack link and reference for a repeat request", async () => {
    const { d, tables } = slowDeps();
    const first = await startCheckout(item, d);
    const second = await startCheckout(item, d);
    expect(second.body.reference).toBe(first.body.reference);
    expect(second.body.authorizationUrl).toBe(first.body.authorizationUrl);
    expect(d.paystackInitialize).toHaveBeenCalledTimes(1);
    expect(tables.payments).toHaveLength(1);
  });

  it("creates one payment when two requests arrive at the same time", async () => {
    const { d, tables } = slowDeps();
    const results = await Promise.all([startCheckout(item, d), startCheckout(item, d), startCheckout(item, d)]);
    expect(new Set(results.map((r) => r.body.reference)).size).toBe(1);
    expect(d.paystackInitialize).toHaveBeenCalledTimes(1);
    expect(tables.payments).toHaveLength(1);
  });

  it("does not share a checkout between members or between items", async () => {
    const { d, tables } = slowDeps();
    await startCheckout(item, d);
    await startCheckout(item, { ...d, member: { id: 8, email: "other@example.com" } });
    await startCheckout({ itemType: "one-on-one" }, { ...d, db: { ...d.db, findGlobal: async () => ({ price: 90000, currency: "GHS" }) } });
    expect(tables.payments).toHaveLength(3);
  });

  it("starts a fresh checkout once the earlier one is abandoned", async () => {
    const { d, tables } = slowDeps();
    const first = await startCheckout(item, d);
    const later = await startCheckout(item, { ...d, now: () => NOW + PENDING_CHECKOUT_REUSE_MS + 1000 });
    expect(later.body.reference).not.toBe(first.body.reference);
    expect(tables.payments).toHaveLength(2);
  });

  it("does not reuse a checkout that is no longer pending, or one at an old price", async () => {
    const { d, tables } = slowDeps();
    await startCheckout(item, d);
    tables.payments[0].status = "success";
    await startCheckout(item, d);
    expect(tables.payments).toHaveLength(2);

    const priced = slowDeps();
    await startCheckout(item, priced.d);
    priced.tables.cohorts[0].price = 175000;
    await startCheckout(item, priced.d);
    expect(priced.tables.payments).toHaveLength(2);
    expect(priced.tables.payments[1]).toMatchObject({ amount: 175000 });
  });

  it("rebuilds the link from the access code for a payment saved before links were stored", async () => {
    const { d, tables } = slowDeps();
    await startCheckout(item, d);
    tables.payments[0].metadata = { callbackUrl: "x" };
    const again = await startCheckout(item, d);
    expect(again.body.authorizationUrl).toBe("https://checkout.paystack.com/ac_coh_1");
  });

  it("reuses an event's pending registration instead of creating a second one", async () => {
    const event = { id: 5, status: "published", pricing: "paid", amount: 5000, currency: "GHS" };
    const { d, tables } = slowDeps();
    d.eventsOn = true;
    tables.events.push(event);
    const first = await startCheckout({ itemType: "event", itemId: 5 }, d);
    expect(first.status).toBe(200);
    await startCheckout({ itemType: "event", itemId: 5 }, d);
    expect(tables["event-registrations"]).toHaveLength(1);
    expect(tables.payments).toHaveLength(1);
  });
});
