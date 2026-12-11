import { describe, expect, it, vi } from "vitest";
import { parseCheckoutRequest, startCheckout, type CheckoutDeps } from "@/lib/payments/initialize";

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
