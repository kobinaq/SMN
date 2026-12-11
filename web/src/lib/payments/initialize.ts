/**
 * Server side of POST /api/payments/initialize. The client names an item
 * (type + id); the amount and currency always come from the Payload record.
 * Any amount the client sends is ignored.
 */
import { z } from "zod";
import { numericId, relationId } from "@/lib/payments/checkout";
import { withCheckoutLock, type CheckoutLockStore } from "@/lib/payments/checkout-lock";
import {
  cohortOffer,
  eventOffer,
  lmsCourseOffer,
  oneOnOneOffer,
  PAY_ITEM_TYPES,
  type Offer,
  type PayItemType,
} from "@/lib/payments/priced-item";
import { SEAT_HOLDING_ENROLLMENT_STATUSES } from "@/lib/programs/next-open-cohort";

type Doc = Record<string, unknown>;

/** The slice of the Payload local API checkout uses. */
export type CheckoutDB = {
  find(args: Doc): Promise<{ docs: Doc[] }>;
  findByID(args: Doc): Promise<Doc>;
  findGlobal(args: Doc): Promise<Doc>;
  create(args: Doc): Promise<Doc>;
  count(args: Doc): Promise<{ totalDocs: number }>;
};

/**
 * An `initialized` payment younger than this is still a live checkout, so a
 * repeat request (double click, second tab) gets the same Paystack link back.
 * Older ones are treated as abandoned and a fresh checkout is created.
 */
export const PENDING_CHECKOUT_REUSE_MS = 30 * 60 * 1000;

const PAYSTACK_CHECKOUT_BASE = "https://checkout.paystack.com";

export type CheckoutDeps = {
  db: CheckoutDB;
  member: { id: string | number; email: string };
  eventsOn: boolean;
  /** Per member and item lock. Null (tests, no transactions) runs without one. */
  lock?: CheckoutLockStore | null;
  now?: () => number;
  site: string;
  newReference: (prefix: string) => string;
  newTicketCode: () => string;
  countConfirmedRegistrations: (eventId: number) => Promise<number>;
  paystackInitialize: (args: {
    email: string;
    amount: number;
    currency: string;
    reference: string;
    callbackUrl: string;
    metadata?: Record<string, unknown>;
  }) => Promise<{ authorizationUrl: string; accessCode: string; reference: string }>;
};

export type CheckoutResult = { status: number; body: Record<string, unknown> };

const idSchema = z.union([z.string().min(1), z.number()]);

const requestSchema = z.union([
  z.object({ itemType: z.enum(PAY_ITEM_TYPES), itemId: idSchema.optional() }),
  // Legacy shape kept for EventRegisterButton and older course buttons.
  z.object({ kind: z.enum(["event", "course"]), eventId: idSchema.optional(), courseId: idSchema.optional() }),
]);

export type CheckoutItem = { itemType: PayItemType; itemId?: string | number };

/** Parse either request shape into { itemType, itemId }. Unknown keys (such as an amount) are dropped. */
export function parseCheckoutRequest(body: unknown): CheckoutItem | null {
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) return null;
  const data = parsed.data;
  if ("itemType" in data) return { itemType: data.itemType, itemId: data.itemId };
  return data.kind === "event" ? { itemType: "event", itemId: data.eventId } : { itemType: "course", itemId: data.courseId };
}

const fail = (status: number, error: string, extra: Record<string, unknown> = {}): CheckoutResult => ({
  status,
  body: { error, ...extra },
});

async function tryFindByID(db: CheckoutDB, collection: string, id: number): Promise<Doc | null> {
  if (!id) return null;
  try {
    return await db.findByID({ collection, id, depth: 0, overrideAccess: true });
  } catch {
    return null;
  }
}

type Prepared = {
  offer: Offer;
  prefix: string;
  callbackPath: string;
  paymentLinks: Doc;
  metadata: Doc;
  /** Runs after Paystack accepts the checkout, before the payment row is saved. */
  beforeSave?: (reference: string, txArgs: Doc) => Promise<Doc>;
};

async function prepare(item: CheckoutItem, deps: CheckoutDeps): Promise<Prepared | CheckoutResult> {
  const { db, member } = deps;
  const memberId = numericId(member.id);

  if (item.itemType === "one-on-one") {
    const global = await db.findGlobal({ slug: "one-on-one", depth: 0, overrideAccess: true });
    const offer = oneOnOneOffer(global as { price?: number | null; currency?: string | null });
    if (!offer) return fail(400, "One-on-One training is not open for online payment.");
    const prior = await db.find({
      collection: "enrollments",
      limit: 1,
      depth: 0,
      where: {
        and: [
          { member: { equals: memberId } },
          { offering: { equals: "one-on-one" } },
          { status: { in: [...SEAT_HOLDING_ENROLLMENT_STATUSES] } },
        ],
      },
      overrideAccess: true,
    });
    if (prior.docs[0]) return fail(409, "You already have an active One-on-One enrollment.");
    return {
      offer,
      prefix: "one",
      callbackPath: "/app/learning",
      paymentLinks: { kind: "one-on-one" },
      metadata: { kind: "one-on-one" },
    };
  }

  const itemId = numericId(item.itemId);
  if (!itemId) return fail(400, "Choose an item to pay for.");

  if (item.itemType === "cohort") {
    const cohort = await tryFindByID(db, "cohorts", itemId);
    if (!cohort) return fail(404, "Cohort not found.");
    const courseId = numericId(cohort.course);
    const course = await tryFindByID(db, "courses", courseId);
    const taken = await db.count({
      collection: "enrollments",
      where: {
        and: [{ cohort: { equals: itemId } }, { status: { in: [...SEAT_HOLDING_ENROLLMENT_STATUSES] } }],
      },
      overrideAccess: true,
    });
    const offer = cohortOffer(cohort, course, taken.totalDocs);
    if (!offer) return fail(400, "This cohort is not open for online payment.");
    const prior = await db.find({
      collection: "enrollments",
      limit: 1,
      depth: 0,
      where: {
        and: [
          { member: { equals: memberId } },
          { cohort: { equals: itemId } },
          { status: { in: [...SEAT_HOLDING_ENROLLMENT_STATUSES] } },
        ],
      },
      overrideAccess: true,
    });
    if (prior.docs[0]) return fail(409, "You are already enrolled in this cohort.");
    return {
      offer,
      prefix: "coh",
      callbackPath: "/app/learning",
      paymentLinks: { kind: "cohort", cohort: itemId, catalogueCourse: courseId || undefined },
      metadata: { kind: "cohort", cohortId: String(itemId) },
    };
  }

  if (item.itemType === "event") {
    // Hidden events are not for sale: same 404 the public pages return.
    if (!deps.eventsOn) return fail(404, "Not found.");
    const event = await tryFindByID(db, "events", itemId);
    if (!event) return fail(404, "Event not found.");
    const offer = eventOffer(event, deps.eventsOn);
    if (!offer) return fail(400, "This event is not open for online payment.");
    if (event.capacity) {
      const taken = await deps.countConfirmedRegistrations(itemId);
      if (taken >= Number(event.capacity)) return fail(409, "This event is full.");
    }
    const prior = await db.find({
      collection: "event-registrations",
      limit: 1,
      depth: 0,
      where: {
        and: [
          { event: { equals: itemId } },
          { member: { equals: memberId } },
          { status: { in: ["confirmed", "checked_in"] } },
        ],
      },
      overrideAccess: true,
    });
    if (prior.docs[0]) return fail(409, "You are already registered.", { ticketId: prior.docs[0].id });
    return {
      offer,
      prefix: "evt",
      callbackPath: "/app/events/tickets",
      paymentLinks: { kind: "event", event: itemId },
      metadata: { kind: "event", eventId: String(itemId) },
      beforeSave: async (reference, txArgs) => {
        const registration = await db.create({
          collection: "event-registrations",
          data: {
            event: itemId,
            member: memberId,
            status: "pending_payment",
            ticketCode: deps.newTicketCode(),
            paystackReference: reference,
            currency: offer.currency,
            registeredAt: new Date().toISOString(),
          },
          overrideAccess: true,
          ...txArgs,
        });
        return { eventRegistration: numericId(registration.id) };
      },
    };
  }

  // "course": an LMS course sold for purchase.
  const course = await tryFindByID(db, "lms-courses", itemId);
  if (!course) return fail(404, "Course not found.");
  const offer = lmsCourseOffer(course);
  if (!offer) return fail(400, "This course is not open for online payment.");
  return {
    offer,
    prefix: "crs",
    callbackPath: "/app/learning",
    paymentLinks: { kind: "course", course: itemId },
    metadata: { kind: "course", courseId: String(itemId) },
  };
}

const LINK_FIELDS = ["cohort", "event", "course"] as const;

/** Stable key for the member + item pair, used for the lock and the reuse lookup. */
function checkoutKey(memberId: number, prepared: Prepared): string {
  const links = prepared.paymentLinks;
  const ids = LINK_FIELDS.map((field) => (links[field] ? `${field}:${relationId(links[field])}` : "")).filter(Boolean);
  return `pay:${memberId}:${String(links.kind)}:${ids.join(",")}`;
}

/** The authorization URL for a stored payment, or null if it cannot be rebuilt. */
function storedAuthorizationUrl(payment: Doc): string | null {
  const meta = payment.metadata;
  const saved = meta && typeof meta === "object" ? (meta as Doc).authorizationUrl : undefined;
  if (typeof saved === "string" && saved) return saved;
  const code = typeof payment.paystackAccessCode === "string" ? payment.paystackAccessCode : "";
  return code ? `${PAYSTACK_CHECKOUT_BASE}/${encodeURIComponent(code)}` : null;
}

/** A live `initialized` payment for this member and item at the same price, if any. */
async function findPendingPayment(
  db: CheckoutDB,
  memberId: number,
  prepared: Prepared,
  nowMs: number,
  txArgs: Doc,
): Promise<Doc | null> {
  const links = prepared.paymentLinks;
  const cutoff = nowMs - PENDING_CHECKOUT_REUSE_MS;
  const and: Doc[] = [
    { member: { equals: memberId } },
    { kind: { equals: links.kind } },
    { status: { equals: "initialized" } },
    { createdAt: { greater_than: new Date(cutoff).toISOString() } },
  ];
  for (const field of LINK_FIELDS) if (links[field]) and.push({ [field]: { equals: numericId(links[field]) } });
  const found = await db.find({
    collection: "payments",
    where: { and },
    sort: "-createdAt",
    limit: 5,
    depth: 0,
    overrideAccess: true,
    ...txArgs,
  });
  // Re-check in code too: the where clause is the fast path, this is the rule.
  return (
    found.docs.find((payment) => {
      if (payment.status !== "initialized" || payment.kind !== links.kind) return false;
      if (numericId(payment.member) !== memberId) return false;
      for (const field of LINK_FIELDS) {
        if (links[field] && numericId(payment[field]) !== numericId(links[field])) return false;
      }
      const created = Date.parse(String(payment.createdAt ?? ""));
      if (!Number.isFinite(created) || created <= cutoff) return false;
      // A price change since then means the old checkout would charge the wrong amount.
      if (Number(payment.amount) !== prepared.offer.amount) return false;
      if (String(payment.currency || "GHS").toUpperCase() !== prepared.offer.currency.toUpperCase()) return false;
      return typeof payment.paystackReference === "string" && storedAuthorizationUrl(payment) !== null;
    }) ?? null
  );
}

export async function startCheckout(item: CheckoutItem, deps: CheckoutDeps): Promise<CheckoutResult> {
  if (!deps.member.email) return fail(400, "Member email is required for checkout.");
  const prepared = await prepare(item, deps);
  if ("status" in prepared) return prepared;

  const memberId = numericId(deps.member.id);
  // One checkout at a time per member and item: a concurrent request waits
  // here, then finds the payment the first one created and reuses it.
  return withCheckoutLock(deps.lock ?? null, checkoutKey(memberId, prepared), async (txId) => {
    const txArgs: Doc = txId ? { req: { transactionID: txId } } : {};
    const nowMs = (deps.now ?? Date.now)();

    const pending = await findPendingPayment(deps.db, memberId, prepared, nowMs, txArgs);
    if (pending) {
      return {
        status: 200,
        body: {
          ok: true,
          authorizationUrl: storedAuthorizationUrl(pending),
          reference: String(pending.paystackReference),
          reused: true,
        },
      } satisfies CheckoutResult;
    }

    const reference = deps.newReference(prepared.prefix);
    const callbackUrl = `${deps.site}${prepared.callbackPath}?reference=${encodeURIComponent(reference)}`;
    const init = await deps.paystackInitialize({
      email: deps.member.email,
      amount: prepared.offer.amount,
      currency: prepared.offer.currency,
      reference,
      callbackUrl,
      metadata: { ...prepared.metadata, memberId: String(deps.member.id) },
    });
    const extra = prepared.beforeSave ? await prepared.beforeSave(init.reference, txArgs) : {};

    await deps.db.create({
      collection: "payments",
      data: {
        ...prepared.paymentLinks,
        ...extra,
        member: memberId,
        amount: prepared.offer.amount,
        currency: prepared.offer.currency,
        status: "initialized",
        paystackReference: init.reference,
        paystackAccessCode: init.accessCode,
        metadata: { callbackUrl, authorizationUrl: init.authorizationUrl },
      },
      overrideAccess: true,
      ...txArgs,
    });

    return {
      status: 200,
      body: { ok: true, authorizationUrl: init.authorizationUrl, reference: init.reference },
    } satisfies CheckoutResult;
  });
}
