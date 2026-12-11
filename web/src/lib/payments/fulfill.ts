import type { Payload } from "payload";
import { payloadCohortSeatStore, withCohortSeat, type CohortSeatStore } from "@/lib/payments/cohort-seat";
import { sendEmail } from "@/lib/email";
import { grantCourseEnrollment } from "@/lib/lms-enroll";
import { paymentStatusAfterFailedDelivery, relationId } from "@/lib/payments/checkout";
import { sendPaymentReceiptEmail } from "@/lib/payments/emails";
import { formatMinorAmount, newTicketCode, paystackRefund, paystackVerify } from "@/lib/payments/paystack";
import { getServerURL } from "@/lib/server-url";

/** Postgres unique_violation (23505), possibly wrapped by the driver or Payload. */
export function isUniqueViolation(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; current && depth < 5; depth++) {
    const e = current as { code?: unknown; message?: unknown; cause?: unknown };
    if (e.code === "23505") return true;
    if (typeof e.message === "string" && /duplicate key value violates unique constraint/i.test(e.message)) return true;
    current = e.cause;
  }
  return false;
}

/** Loose Payload surface until generate:types includes payments / event-registrations. */
type DB = {
  find(args: Record<string, unknown>): Promise<{ docs: Array<Record<string, unknown>> }>;
  findByID(args: Record<string, unknown>): Promise<Record<string, unknown>>;
  create(args: Record<string, unknown>): Promise<Record<string, unknown>>;
  update(args: Record<string, unknown>): Promise<Record<string, unknown>>;
  count(args: Record<string, unknown>): Promise<{ totalDocs: number }>;
};

function db(payload: Payload): DB {
  return payload as unknown as DB;
}

function relId(value: unknown) {
  return relationId(value);
}

function paymentMeta(payment: Record<string, unknown>): Record<string, unknown> {
  const value = payment.metadata;
  return value && typeof value === "object" && !Array.isArray(value)
    ? { ...(value as Record<string, unknown>) }
    : {};
}

async function refundUndeliveredPayment(
  payload: Payload,
  payment: Record<string, unknown>,
  extra: Record<string, unknown>,
) {
  const p = db(payload);
  let refunded = false;
  try {
    await paystackRefund(String(payment.paystackReference || ""));
    refunded = true;
  } catch (error) {
    extra.refundError = error instanceof Error ? error.message : "Refund failed.";
  }
  const status = paymentStatusAfterFailedDelivery(refunded);
  await p.update({
    collection: "payments",
    id: payment.id,
    data: {
      status,
      metadata: { ...paymentMeta(payment), ...extra, refunded },
    },
    overrideAccess: true,
  });
  return { refunded, status };
}

async function memberEmail(payload: Payload, memberId: string) {
  try {
    const member = await db(payload).findByID({
      collection: "members",
      id: memberId,
      depth: 0,
      overrideAccess: true,
    });
    return {
      email: String(member.email || ""),
      name: String(member.name || "there"),
    };
  } catch {
    return { email: "", name: "there" };
  }
}

async function notifyEventConfirmed(
  payload: Payload,
  memberId: string,
  eventTitle: string,
  ticketCode: string,
  registrationId: string | number,
  onlineUrl?: string,
) {
  const member = await memberEmail(payload, memberId);
  if (!member.email) return;
  const site = getServerURL();
  const ticketUrl = `${site}/app/events/tickets?id=${registrationId}`;
  const joinLine = onlineUrl ? `\nJoin link: ${onlineUrl}\n` : "\n";
  await sendEmail({
    to: member.email,
    subject: `You're registered: ${eventTitle}`,
    text: `Hi ${member.name},\n\nYou're confirmed for ${eventTitle}.\n\nTicket code: ${ticketCode}${joinLine}\nView your ticket: ${ticketUrl}\n\nThink Social Academy`,
  });
}

async function notifyCourseReceipt(
  payload: Payload,
  memberId: string,
  programName: string,
  amount: number,
  currency: string,
  classroomUrl?: string,
) {
  const member = await memberEmail(payload, memberId);
  if (!member.email) return;
  const site = getServerURL();
  const classLine = classroomUrl ? `\nJoin Classroom: ${classroomUrl}\n` : "\n";
  await sendEmail({
    to: member.email,
    subject: `Payment received: ${programName}`,
    text: `Hi ${member.name},\n\nWe received your payment of ${formatMinorAmount(amount, currency)} for ${programName}.${classLine}\nOpen learning: ${site}/app/learning\n\nThink Social Academy`,
  });
}

/** What Paystack says was paid, from a verify call or a signed webhook. */
export type PaidAmount = { amount: number; currency?: string | null };

type Queryable = { query: (text: string, values?: unknown[]) => Promise<{ rows: Array<Record<string, unknown>> }> };

function pgPool(payload: Payload): Queryable | null {
  const pool = (payload as unknown as { db?: { pool?: Queryable } }).db?.pool;
  return pool && typeof pool.query === "function" ? pool : null;
}

/**
 * How long a delivery claim holds the payment. Delivery takes a few seconds; if
 * the process dies mid-way the claim lapses after this and the next verify,
 * return page or Paystack webhook retry delivers it. Delivery is idempotent, so
 * a late first runner and a second runner cannot create a second enrollment.
 */
export const DELIVERY_LEASE_SECONDS = 300;

/**
 * Take the delivery claim for an `initialized` payment in one conditional
 * UPDATE, so only one caller (verify, callback page or webhook) delivers at a
 * time. The claim is a timestamp in payments.metadata; the status stays
 * `initialized` until delivery is complete, so a crash never leaves a payment
 * marked `success` with no enrollment. Returns false when another live claim
 * holds it.
 */
async function claimPayment(payload: Payload, paymentId: unknown): Promise<boolean> {
  const pool = pgPool(payload);
  if (pool) {
    const result = await pool.query(
      `UPDATE "payments"
       SET "metadata" = COALESCE("metadata", '{}'::jsonb) || jsonb_build_object('deliveryClaimedAt', clock_timestamp()::text),
           "updated_at" = now()
       WHERE "id" = $1 AND "status" = 'initialized'
         AND ("metadata"->>'deliveryClaimedAt' IS NULL
              OR ("metadata"->>'deliveryClaimedAt')::timestamptz < clock_timestamp() - make_interval(secs => $2))
       RETURNING "id"`,
      [paymentId, DELIVERY_LEASE_SECONDS],
    );
    return result.rows.length === 1;
  }
  // No Postgres pool (unit tests): fall back to a read-then-write check.
  const p = db(payload);
  const fresh = await p.findByID({ collection: "payments", id: paymentId, depth: 0, overrideAccess: true });
  if (fresh.status !== "initialized") return false;
  const meta = paymentMeta(fresh);
  const claimedAt = Date.parse(String(meta.deliveryClaimedAt ?? ""));
  if (Number.isFinite(claimedAt) && Date.now() - claimedAt < DELIVERY_LEASE_SECONDS * 1000) return false;
  await p.update({
    collection: "payments",
    id: paymentId,
    data: { metadata: { ...meta, deliveryClaimedAt: new Date().toISOString() } },
    overrideAccess: true,
  });
  return true;
}

/** Drop the claim when delivery threw, so the next attempt does not wait out the lease. */
async function releaseClaim(payload: Payload, paymentId: unknown) {
  try {
    const pool = pgPool(payload);
    if (pool) {
      await pool.query(
        `UPDATE "payments" SET "metadata" = "metadata" - 'deliveryClaimedAt', "updated_at" = now()
         WHERE "id" = $1 AND "status" = 'initialized'`,
        [paymentId],
      );
    } else {
      const p = db(payload);
      const fresh = await p.findByID({ collection: "payments", id: paymentId, depth: 0, overrideAccess: true });
      if (fresh.status !== "initialized") return;
      const meta = paymentMeta(fresh);
      delete meta.deliveryClaimedAt;
      await p.update({ collection: "payments", id: paymentId, data: { metadata: meta }, overrideAccess: true });
    }
  } catch (error) {
    console.error("[payments-release-claim]", error instanceof Error ? error.message : "failed");
  }
}

/**
 * Claim the one email for a payment. Returns true for exactly one caller, even
 * when delivery is retried or two callers race. The email is therefore at most
 * once: a crash between claiming and sending loses it rather than sending twice.
 */
async function claimReceipt(payload: Payload, paymentId: unknown): Promise<boolean> {
  const pool = pgPool(payload);
  if (pool) {
    const result = await pool.query(
      `UPDATE "payments"
       SET "metadata" = COALESCE("metadata", '{}'::jsonb) || jsonb_build_object('receiptSentAt', clock_timestamp()::text),
           "updated_at" = now()
       WHERE "id" = $1 AND "metadata"->>'receiptSentAt' IS NULL
       RETURNING "id"`,
      [paymentId],
    );
    return result.rows.length === 1;
  }
  const p = db(payload);
  const fresh = await p.findByID({ collection: "payments", id: paymentId, depth: 0, overrideAccess: true });
  const meta = paymentMeta(fresh);
  if (meta.receiptSentAt) return false;
  await p.update({
    collection: "payments",
    id: paymentId,
    data: { metadata: { ...meta, receiptSentAt: new Date().toISOString() } },
    overrideAccess: true,
  });
  return true;
}

/** Send a payment's receipt or ticket email once. A failed email never undoes a delivered payment. */
async function sendOnce(payload: Payload, paymentId: unknown, send: () => Promise<void>) {
  try {
    if (!(await claimReceipt(payload, paymentId))) return;
    await send();
  } catch (error) {
    console.error("[payments-receipt-email]", error instanceof Error ? error.message : "failed");
  }
}

/** True when Paystack's amount and currency match what the server charged. */
export function paidAmountMatches(payment: { amount?: unknown; currency?: unknown }, paid: PaidAmount): boolean {
  const expectedCurrency = String(payment.currency || "GHS").toUpperCase();
  const paidCurrency = String(paid.currency || expectedCurrency).toUpperCase();
  return Number(paid.amount) === Number(payment.amount) && paidCurrency === expectedCurrency;
}

async function sendReceipt(
  payload: Payload,
  memberId: string,
  description: string,
  reference: string,
  amount: number,
  currency: string,
) {
  try {
    const member = await memberEmail(payload, memberId);
    if (!member.email) return;
    await sendPaymentReceiptEmail({
      to: member.email,
      name: member.name,
      description,
      reference,
      amount,
      currency,
      nextStepUrl: `${getServerURL()}/app/learning`,
    });
  } catch (error) {
    // A failed email never undoes a delivered payment.
    console.error("[payments-receipt-email]", error instanceof Error ? error.message : "failed");
  }
}

/**
 * Idempotent success handler for every payment kind. Pass `paid` (from
 * Paystack verify or a signed webhook) to reject an amount or currency that
 * differs from the stored payment.
 */
export async function fulfillSuccessfulPayment(
  payload: Payload,
  reference: string,
  opts: { paid?: PaidAmount; seatStore?: CohortSeatStore | null } = {},
) {
  const p = db(payload);
  const existing = await p.find({
    collection: "payments",
    limit: 1,
    depth: 0,
    where: { paystackReference: { equals: reference } },
    overrideAccess: true,
  });
  const payment = existing.docs[0];
  if (!payment) return { ok: false as const, reason: "payment_not_found" as const };
  if (payment.status === "success") return { ok: true as const, already: true as const, payment };
  if (payment.status !== "initialized") return { ok: false as const, reason: "not_pending" as const };

  if (opts.paid && !paidAmountMatches(payment, opts.paid)) {
    await p.update({
      collection: "payments",
      id: payment.id,
      data: {
        status: "needs_refund",
        metadata: {
          ...paymentMeta(payment),
          amountMismatch: { paidAmount: Number(opts.paid.amount), paidCurrency: opts.paid.currency ?? null },
        },
      },
      overrideAccess: true,
    });
    return { ok: false as const, reason: "amount_mismatch" as const };
  }

  if (!(await claimPayment(payload, payment.id))) {
    // Someone else holds a live claim. If they finished, it is done; if not,
    // report it as in progress so the webhook answers non-200 and Paystack
    // retries after the claim lapses should that other runner have crashed.
    const latest = await p.findByID({ collection: "payments", id: payment.id, depth: 0, overrideAccess: true });
    if (latest.status === "success") return { ok: true as const, already: true as const, payment: latest };
    if (latest.status !== "initialized") return { ok: false as const, reason: "not_pending" as const };
    return { ok: false as const, reason: "delivery_in_progress" as const };
  }

  try {
    return await deliverPayment(payload, payment, reference, opts);
  } catch (error) {
    await releaseClaim(payload, payment.id);
    throw error;
  }
}

async function findPriorCohortEnrollment(p: DB, memberId: string, cohortId: string, txId?: string) {
  const prior = await p.find({
    collection: "enrollments",
    limit: 1,
    depth: 0,
    where: {
      and: [
        { member: { equals: memberId } },
        { cohort: { equals: cohortId } },
        { status: { in: ["active", "paused"] } },
      ],
    },
    overrideAccess: true,
    ...(txId ? { req: { transactionID: txId } } : {}),
  });
  return prior.docs[0];
}

async function deliverPayment(
  payload: Payload,
  payment: Record<string, unknown>,
  reference: string,
  opts: { seatStore?: CohortSeatStore | null },
) {
  const p = db(payload);
  const kind = String(payment.kind);
  const memberId = relId(payment.member);

  if (kind === "cohort") {
    const cohortId = relId(payment.cohort);
    const cohort = await p.findByID({ collection: "cohorts", id: cohortId, depth: 0, overrideAccess: true });
    const enrollmentData = {
      member: Number(memberId),
      offering: "cohort",
      cohort: Number(cohortId),
      payment: payment.id,
      source: "paystack",
      externalReference: reference,
      status: "active",
      startsAt: cohort.startsAt ?? undefined,
      endsAt: cohort.endsAt ?? undefined,
      classroomUrl: typeof cohort.meetingUrl === "string" && cohort.meetingUrl ? cohort.meetingUrl : undefined,
    };
    // Seat check and insert under a row lock on the cohort, so two payments
    // finishing together cannot both take the last seat. A member who is
    // already enrolled (for example staff-granted) takes no new seat.
    let enrollment: Record<string, unknown> | undefined;
    const store = opts.seatStore !== undefined ? opts.seatStore : payloadCohortSeatStore(payload);
    const outcome = await withCohortSeat<Record<string, unknown>>(store, Number(cohortId), async (txId) => {
      const prior = await findPriorCohortEnrollment(p, memberId, cohortId, txId);
      return prior ?? p.create({ collection: "enrollments", data: enrollmentData, overrideAccess: true, req: { transactionID: txId } });
    });
    if (outcome.status === "enrolled") {
      enrollment = outcome.value;
    } else if (outcome.status === "seat_unavailable") {
      // Full. Only a member who already holds a seat can still be linked.
      enrollment = await findPriorCohortEnrollment(p, memberId, cohortId);
      if (!enrollment) {
        // The last seat went while this payment was in flight. Flag it for
        // staff (no automatic Paystack refund); they refund or move the learner.
        await p.update({
          collection: "payments",
          id: payment.id,
          data: {
            status: "needs_refund",
            metadata: { ...paymentMeta(payment), seatUnavailable: true, cohortId: String(cohortId) },
          },
          overrideAccess: true,
        });
        return { ok: false as const, reason: "seat_unavailable" as const };
      }
    } else {
      // No transaction support (not Postgres): plain check and insert.
      enrollment =
        (await findPriorCohortEnrollment(p, memberId, cohortId)) ??
        (await p.create({ collection: "enrollments", data: enrollmentData, overrideAccess: true }));
    }
    await p.update({
      collection: "payments",
      id: payment.id,
      data: { status: "success", enrollment: enrollment.id },
      overrideAccess: true,
    });
    await sendOnce(payload, payment.id, () =>
      sendReceipt(
        payload,
        memberId,
        String(cohort.name || "your cohort"),
        reference,
        Number(payment.amount || 0),
        String(payment.currency || "GHS"),
      ),
    );
    return { ok: true as const, kind: "cohort" as const, enrollment, payment };
  }

  if (kind === "one-on-one") {
    const prior = await p.find({
      collection: "enrollments",
      limit: 1,
      depth: 0,
      where: { and: [{ member: { equals: memberId } }, { externalReference: { equals: reference } }] },
      overrideAccess: true,
    });
    let enrollment = prior.docs[0];
    if (!enrollment) {
      try {
        enrollment = await p.create({
        collection: "enrollments",
        data: {
          member: Number(memberId),
          offering: "one-on-one",
          payment: payment.id,
          source: "paystack",
          externalReference: reference,
          status: "active",
        },
        overrideAccess: true,
        });
      } catch (error) {
        // The unique index on (member, payment) for One-on-One rejected a second
        // insert: another delivery of this payment got there first. Use its row.
        if (!isUniqueViolation(error)) throw error;
        const winner = await p.find({
          collection: "enrollments",
          limit: 1,
          depth: 0,
          where: { and: [{ member: { equals: memberId } }, { payment: { equals: payment.id } }] },
          overrideAccess: true,
        });
        if (!winner.docs[0]) throw error;
        enrollment = winner.docs[0];
      }
    }
    await p.update({
      collection: "payments",
      id: payment.id,
      data: { status: "success", enrollment: enrollment.id },
      overrideAccess: true,
    });
    await sendOnce(payload, payment.id, () =>
      sendReceipt(
        payload,
        memberId,
        "One-on-One training",
        reference,
        Number(payment.amount || 0),
        String(payment.currency || "GHS"),
      ),
    );
    return { ok: true as const, kind: "one-on-one" as const, enrollment, payment };
  }

  if (kind === "event") {
    const eventId = relId(payment.event);
    const event = await p.findByID({
      collection: "events",
      id: eventId,
      depth: 0,
      overrideAccess: true,
    });

    if (event.capacity) {
      const taken = await countConfirmedRegistrations(payload, eventId, { excludePendingRef: reference });
      if (taken >= Number(event.capacity)) {
        await refundUndeliveredPayment(payload, payment, { capacityExceeded: true });
        const pending = await p.find({
          collection: "event-registrations",
          limit: 1,
          depth: 0,
          where: {
            and: [
              { event: { equals: eventId } },
              { member: { equals: memberId } },
              { paystackReference: { equals: reference } },
            ],
          },
          overrideAccess: true,
        });
        if (pending.docs[0]) {
          await p.update({
            collection: "event-registrations",
            id: pending.docs[0].id,
            data: { status: "cancelled" },
            overrideAccess: true,
          });
        }
        return { ok: false as const, reason: "capacity_exceeded" as const };
      }
    }

    const regs = await p.find({
      collection: "event-registrations",
      limit: 1,
      depth: 0,
      where: {
        and: [
          { event: { equals: eventId } },
          { member: { equals: memberId } },
          { paystackReference: { equals: reference } },
        ],
      },
      overrideAccess: true,
    });
    let registration = regs.docs[0];
    const ticketCode = (registration?.ticketCode as string) || newTicketCode();

    if (registration) {
      registration = await p.update({
        collection: "event-registrations",
        id: registration.id,
        data: {
          status: "confirmed",
          ticketCode,
          amountPaid: payment.amount,
          currency: payment.currency,
          registeredAt: new Date().toISOString(),
        },
        overrideAccess: true,
      });
    } else {
      registration = await p.create({
        collection: "event-registrations",
        data: {
          event: eventId,
          member: memberId,
          status: "confirmed",
          ticketCode,
          paystackReference: reference,
          amountPaid: payment.amount,
          currency: payment.currency,
          registeredAt: new Date().toISOString(),
        },
        overrideAccess: true,
      });
    }

    await p.update({
      collection: "payments",
      id: payment.id,
      data: { status: "success", eventRegistration: registration.id },
      overrideAccess: true,
    });

    await sendOnce(payload, payment.id, () =>
      notifyEventConfirmed(
        payload,
        memberId,
        String(event.title || "TSA event"),
        ticketCode,
        registration.id as string | number,
        typeof event.onlineUrl === "string" ? event.onlineUrl : undefined,
      ),
    );

    return { ok: true as const, kind: "event" as const, registration, payment };
  }

  if (kind === "course") {
    const courseId = relId(payment.course) || relId(payment.catalogueCourse);
    const course = await p.findByID({
      collection: "lms-courses",
      id: courseId,
      depth: 0,
      overrideAccess: true,
    });

    if (String(course.status || "") !== "published") {
      await refundUndeliveredPayment(payload, payment, { missingPublishedLms: true });
      return { ok: false as const, reason: "missing_lms" as const };
    }

    const enrollment = await grantCourseEnrollment(payload, {
      memberId,
      course: {
        id: course.id as string | number,
        title: String(course.title || "Program"),
        programKey: String(course.programKey || course.slug || ""),
        slug: String(course.slug || ""),
        delivery: typeof course.delivery === "string" ? course.delivery : "self-paced",
        classroomUrl: typeof course.classroomUrl === "string" ? course.classroomUrl : "",
      },
      source: "paystack",
      externalReference: reference,
    });

    await p.update({
      collection: "payments",
      id: payment.id,
      data: { status: "success", enrollment: enrollment.id, course: course.id },
      overrideAccess: true,
    });

    await sendOnce(payload, payment.id, () =>
      notifyCourseReceipt(
        payload,
        memberId,
        String(course.title || "Program"),
        Number(payment.amount || 0),
        String(payment.currency || "GHS"),
        typeof course.classroomUrl === "string" ? course.classroomUrl : undefined,
      ),
    );

    return { ok: true as const, kind: "course" as const, enrollment, payment };
  }

  await p.update({
    collection: "payments",
    id: payment.id,
    data: { status: "failed" },
    overrideAccess: true,
  });
  return { ok: false as const, reason: "unknown_kind" as const };
}

/**
 * Ask Paystack for the outcome of a reference, then deliver it when it
 * succeeded and the amount matches. Used by /api/payments/verify and the
 * pages Paystack redirects back to.
 */
export async function confirmPaystackReference(payload: Payload, reference: string) {
  const verified = await paystackVerify(reference);
  if (verified.status !== "success") {
    return { ok: false as const, reason: "not_successful" as const, status: verified.status || "failed" };
  }
  return fulfillSuccessfulPayment(payload, reference, {
    paid: { amount: Number(verified.amount), currency: verified.currency },
  });
}

export async function countConfirmedRegistrations(
  payload: Payload,
  eventId: string | number,
  opts?: { excludePendingRef?: string },
) {
  const and: Array<Record<string, unknown>> = [
    { event: { equals: eventId } },
    { status: { in: ["confirmed", "checked_in", "pending_payment"] } },
  ];
  if (opts?.excludePendingRef) {
    and.push({
      or: [
        { paystackReference: { not_equals: opts.excludePendingRef } },
        { paystackReference: { exists: false } },
      ],
    });
  }
  const result = await db(payload).count({
    collection: "event-registrations",
    where: { and },
    overrideAccess: true,
  });
  return result.totalDocs;
}

export async function registerForFreeEvent(payload: Payload, eventId: string | number, memberId: string | number) {
  const p = db(payload);
  const existing = await p.find({
    collection: "event-registrations",
    limit: 1,
    depth: 0,
    where: {
      and: [
        { event: { equals: eventId } },
        { member: { equals: memberId } },
        { status: { in: ["confirmed", "checked_in", "pending_payment"] } },
      ],
    },
    overrideAccess: true,
  });
  if (existing.docs[0]) return existing.docs[0];

  const event = await p.findByID({
    collection: "events",
    id: eventId,
    depth: 0,
    overrideAccess: true,
  });

  if (event.capacity) {
    const taken = await countConfirmedRegistrations(payload, eventId);
    if (taken >= Number(event.capacity)) {
      throw new Error("This event is full.");
    }
  }

  const registration = await p.create({
    collection: "event-registrations",
    data: {
      event: eventId,
      member: memberId,
      status: "confirmed",
      ticketCode: newTicketCode(),
      amountPaid: 0,
      currency: event.currency || "GHS",
      registeredAt: new Date().toISOString(),
    },
    overrideAccess: true,
  });

  await notifyEventConfirmed(
    payload,
    String(memberId),
    String(event.title || "TSA event"),
    String(registration.ticketCode || ""),
    registration.id as string | number,
    typeof event.onlineUrl === "string" ? event.onlineUrl : undefined,
  );

  return registration;
}

export async function cancelEventRegistration(
  payload: Payload,
  registrationId: string | number,
  opts?: { refund?: boolean },
) {
  const p = db(payload);
  const registration = await p.findByID({
    collection: "event-registrations",
    id: registrationId,
    depth: 0,
    overrideAccess: true,
  });

  if (registration.status === "cancelled") return { ok: true as const, registration, refunded: false };

  const updated = await p.update({
    collection: "event-registrations",
    id: registrationId,
    data: { status: "cancelled" },
    overrideAccess: true,
  });

  let refunded = false;
  const reference = typeof registration.paystackReference === "string" ? registration.paystackReference : "";
  if (opts?.refund && reference && Number(registration.amountPaid || 0) > 0) {
    const payments = await p.find({
      collection: "payments",
      limit: 1,
      depth: 0,
      where: { paystackReference: { equals: reference } },
      overrideAccess: true,
    });
    if (payments.docs[0]) {
      const outcome = await refundUndeliveredPayment(payload, payments.docs[0], { cancelledRegistration: true });
      refunded = outcome.refunded;
    }
  }

  return { ok: true as const, registration: updated, refunded };
}
