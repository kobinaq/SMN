/**
 * Server side of POST /api/payments/initialize. The client names an item
 * (type + id); the amount and currency always come from the Payload record.
 * Any amount the client sends is ignored.
 */
import { z } from "zod";
import { numericId } from "@/lib/payments/checkout";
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

export type CheckoutDeps = {
  db: CheckoutDB;
  member: { id: string | number; email: string };
  eventsOn: boolean;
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
  beforeSave?: (reference: string) => Promise<Doc>;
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
      beforeSave: async (reference) => {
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

export async function startCheckout(item: CheckoutItem, deps: CheckoutDeps): Promise<CheckoutResult> {
  if (!deps.member.email) return fail(400, "Member email is required for checkout.");
  const prepared = await prepare(item, deps);
  if ("status" in prepared) return prepared;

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
  const extra = prepared.beforeSave ? await prepared.beforeSave(init.reference) : {};

  await deps.db.create({
    collection: "payments",
    data: {
      ...prepared.paymentLinks,
      ...extra,
      member: numericId(deps.member.id),
      amount: prepared.offer.amount,
      currency: prepared.offer.currency,
      status: "initialized",
      paystackReference: init.reference,
      paystackAccessCode: init.accessCode,
      metadata: { callbackUrl },
    },
    overrideAccess: true,
  });

  return { status: 200, body: { ok: true, authorizationUrl: init.authorizationUrl, reference: init.reference } };
}
