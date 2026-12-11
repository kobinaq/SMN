/**
 * Server side of POST /api/staff/payments/[id]/handle. Records that staff
 * dealt with a needs_refund payment (who, when, note). It is bookkeeping only:
 * it never calls Paystack and never changes the payment status.
 */
import { z } from "zod";
import { canStaff, staffRole } from "@/lib/staff-permissions";
import { REFUND_NOTE_MAX } from "@/lib/payments/refund-queue";

type Doc = Record<string, unknown>;

export type HandleStaff = { id: string | number; collection?: string; role?: string | null } | null;

export type HandleDeps = {
  staff: HandleStaff;
  findPayment: (id: number) => Promise<Doc | null>;
  /** Writes only if the payment is still needs_refund and unhandled; resolves to whether it wrote. */
  markHandled: (id: number, data: { handledAt: string; handledBy: string | number; handledNote: string }) => Promise<boolean>;
  audit: (event: { action: string; entityId: string; reason: string; before: Doc; after: Doc }) => Promise<void>;
  now?: () => Date;
};

export type HandleResult = { status: number; body: Record<string, unknown> };

const bodySchema = z.object({
  note: z
    .string()
    .trim()
    .min(1, "A note is required.")
    .max(REFUND_NOTE_MAX, `Keep the note under ${REFUND_NOTE_MAX} characters.`),
});

export async function handleRefund(deps: HandleDeps, rawId: string, rawBody: unknown): Promise<HandleResult> {
  const { staff } = deps;
  if (!staff || staff.collection !== "users") return { status: 401, body: { error: "Staff access required." } };
  if (!staffRole(staff as never) || !canStaff(staff as never, "support")) {
    return { status: 403, body: { error: "Only support or super-admin staff can mark a refund handled." } };
  }

  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) return { status: 404, body: { error: "Payment not found." } };
  const parsed = bodySchema.safeParse(rawBody);
  if (!parsed.success) return { status: 400, body: { error: parsed.error.issues[0]?.message ?? "Invalid request." } };

  const payment = await deps.findPayment(id);
  if (!payment) return { status: 404, body: { error: "Payment not found." } };
  if (payment.status !== "needs_refund") return { status: 409, body: { error: "This payment does not need a refund." } };
  if (payment.handledAt) return { status: 409, body: { error: "This payment is already marked handled." } };

  const handledAt = (deps.now?.() ?? new Date()).toISOString();
  const wrote = await deps.markHandled(id, { handledAt, handledBy: staff.id, handledNote: parsed.data.note });
  if (!wrote) return { status: 409, body: { error: "This payment is already marked handled." } };

  try {
    await deps.audit({
      action: "payment.refund_handled",
      entityId: String(id),
      reason: parsed.data.note,
      before: { status: "needs_refund", handled: false },
      after: { status: "needs_refund", handled: true, handledAt },
    });
  } catch (error) {
    console.error("payment.refund_handled audit failed", error);
  }
  return { status: 200, body: { ok: true, handledAt } };
}
