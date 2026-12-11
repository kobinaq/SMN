/**
 * The needs_refund queue. A payment is "handled" once staff record who sorted
 * out the refund in the Paystack dashboard; its status stays needs_refund.
 */
type Doc = Record<string, unknown>;

export const REFUND_NOTE_MAX = 1000;

export const pendingRefundWhere = {
  and: [{ status: { equals: "needs_refund" } }, { handledAt: { exists: false } }],
};

export function isHandled(payment: Doc): boolean {
  return Boolean(payment.handledAt);
}

function meta(payment: Doc): Doc {
  const value = payment.metadata;
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Doc) : {};
}

export type RefundFlags = {
  seatUnavailable: boolean;
  amountMismatch: { paidAmount: number | null; paidCurrency: string | null } | null;
};

/** Plain-words flags read from the metadata that fulfill.ts writes. */
export function refundFlags(payment: Doc): RefundFlags {
  const m = meta(payment);
  const mismatch = m.amountMismatch;
  const detail = mismatch && typeof mismatch === "object" ? (mismatch as Doc) : null;
  return {
    seatUnavailable: m.seatUnavailable === true,
    amountMismatch: mismatch
      ? {
          paidAmount: typeof detail?.paidAmount === "number" ? detail.paidAmount : null,
          paidCurrency: typeof detail?.paidCurrency === "string" ? detail.paidCurrency : null,
        }
      : null,
  };
}

export function refundReasons(payment: Doc): string[] {
  const flags = refundFlags(payment);
  const reasons: string[] = [];
  if (flags.seatUnavailable) reasons.push("Seat was taken while paying");
  if (flags.amountMismatch) reasons.push("Amount paid did not match the price");
  return reasons;
}

/** Split needs_refund payments into the open queue and the handled tab. Other statuses are ignored. */
export function selectRefundQueue<T extends Doc>(payments: T[]) {
  const needing = payments.filter((p) => p.status === "needs_refund");
  return {
    pending: needing.filter((p) => !isHandled(p)),
    handled: needing.filter(isHandled),
  };
}
