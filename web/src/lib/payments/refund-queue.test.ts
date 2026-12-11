import { describe, expect, it } from "vitest";
import { pendingRefundWhere, refundFlags, refundReasons, selectRefundQueue } from "@/lib/payments/refund-queue";

const pay = (id: number, over: Record<string, unknown> = {}) => ({ id, status: "needs_refund", ...over });

describe("selectRefundQueue", () => {
  it("keeps only needs_refund payments and splits open from handled", () => {
    const { pending, handled } = selectRefundQueue([
      pay(1),
      pay(2, { handledAt: "2026-12-01T00:00:00.000Z" }),
      pay(3, { status: "success" }),
      pay(4, { status: "refunded" }),
    ]);
    expect(pending.map((p) => p.id)).toEqual([1]);
    expect(handled.map((p) => p.id)).toEqual([2]);
  });

  it("asks the database for unhandled needs_refund rows", () => {
    expect(pendingRefundWhere.and).toEqual([{ status: { equals: "needs_refund" } }, { handledAt: { exists: false } }]);
  });
});

describe("refundFlags", () => {
  it("flags seat-unavailable payments in plain words", () => {
    const payment = pay(1, { metadata: { seatUnavailable: true, cohortId: "9" } });
    expect(refundFlags(payment).seatUnavailable).toBe(true);
    expect(refundReasons(payment)).toEqual(["Seat was taken while paying"]);
  });

  it("flags amount mismatches with the paid amount", () => {
    const payment = pay(1, { metadata: { amountMismatch: { paidAmount: 5000, paidCurrency: "GHS" } } });
    expect(refundFlags(payment).amountMismatch).toEqual({ paidAmount: 5000, paidCurrency: "GHS" });
    expect(refundFlags(payment).seatUnavailable).toBe(false);
  });

  it("is quiet for payments with no flags or odd metadata", () => {
    expect(refundReasons(pay(1))).toEqual([]);
    expect(refundReasons(pay(1, { metadata: "text" }))).toEqual([]);
    expect(refundReasons(pay(1, { metadata: [] }))).toEqual([]);
  });
});
