import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { checkoutRequestBody, programPayTarget, shouldShowPayButton, startPayment } from "@/lib/payments/pay-client";

describe("shouldShowPayButton", () => {
  it.each([[0, false], [null, false], [undefined, false], [-100, false], [12.5, false], [100, true], [150000, true]])(
    "%s -> %s",
    (amount, shown) => expect(shouldShowPayButton(amount)).toBe(shown),
  );
});

describe("checkoutRequestBody", () => {
  it("sends the item only, never an amount", () => {
    expect(checkoutRequestBody({ itemType: "cohort", itemId: "3" })).toEqual({ itemType: "cohort", itemId: "3" });
    expect(checkoutRequestBody({ itemType: "one-on-one" })).toEqual({ itemType: "one-on-one" });
  });
});

describe("programPayTarget", () => {
  const cohort = { id: "3", price: 150000, currency: "GHS", seatsLeft: 4 };
  it("gives a priced open cohort a pay button", () => {
    expect(programPayTarget({ kind: "cohort", nextCohort: cohort }, true)).toEqual({ itemType: "cohort", itemId: "3", amount: 150000, currency: "GHS" });
  });
  it("keeps the current CTA for free, unpriced, full or missing cohorts", () => {
    expect(programPayTarget({ kind: "cohort", nextCohort: { ...cohort, price: 0 } }, true)).toBeNull();
    expect(programPayTarget({ kind: "cohort", nextCohort: { ...cohort, price: null } }, true)).toBeNull();
    expect(programPayTarget({ kind: "cohort", nextCohort: { ...cohort, seatsLeft: 0 } }, true)).toBeNull();
    expect(programPayTarget({ kind: "cohort", nextCohort: null }, true)).toBeNull();
  });
  it("gives priced One-on-One a pay button and unpriced none", () => {
    expect(programPayTarget({ kind: "one-on-one", oneOnOne: { price: 90000, currency: "GHS" } }, true)).toMatchObject({ itemType: "one-on-one", amount: 90000 });
    expect(programPayTarget({ kind: "one-on-one", oneOnOne: { price: null, currency: "GHS" } }, true)).toBeNull();
    expect(programPayTarget({ kind: "one-on-one", oneOnOne: { price: 0, currency: "GHS" } }, true)).toBeNull();
  });
  it("hides every pay button when Paystack is not configured", () => {
    expect(programPayTarget({ kind: "cohort", nextCohort: cohort }, false)).toBeNull();
    expect(programPayTarget({ kind: "one-on-one", oneOnOne: { price: 90000, currency: "GHS" } }, false)).toBeNull();
  });
  it("never gives Specialized Marketing Workshops a pay button", () => {
    expect(programPayTarget({ kind: "workshops" }, true)).toBeNull();
  });
});

describe("startPayment", () => {
  const ok = (status: number, body: unknown) => vi.fn(async () => new Response(JSON.stringify(body), { status }));

  it("posts only the item and redirects to Paystack", async () => {
    const fetchImpl = ok(200, { ok: true, authorizationUrl: "https://checkout.paystack.test/x" });
    const outcome = await startPayment({ itemType: "cohort", itemId: 3 }, "/programs/cohorts/a", fetchImpl as never);
    expect(outcome).toEqual({ action: "redirect", url: "https://checkout.paystack.test/x" });
    const init = (fetchImpl.mock.calls[0] as unknown[])[1] as RequestInit;
    expect(JSON.parse(String(init.body))).toEqual({ itemType: "cohort", itemId: 3 });
  });

  it("sends a signed-out visitor to login and back", async () => {
    const outcome = await startPayment({ itemType: "one-on-one" }, "/programs/one-on-one", ok(401, { signInRequired: true }) as never);
    expect(outcome).toEqual({ action: "sign-in", url: "/login?callbackUrl=%2Fprograms%2Fone-on-one" });
  });

  it("surfaces the server's error", async () => {
    const outcome = await startPayment({ itemType: "cohort", itemId: 3 }, "/", ok(409, { error: "You are already enrolled in this cohort." }) as never);
    expect(outcome).toEqual({ action: "error", message: "You are already enrolled in this cohort." });
  });
});

describe("PricePanel pay target", () => {
  it("priced One-on-One gets a pay target only when Paystack is configured, else the panel keeps Enquire", () => {
    const priced = { price: 500000, currency: "GHS" };
    expect(programPayTarget({ kind: "one-on-one", oneOnOne: priced }, true)).toMatchObject({ itemType: "one-on-one", amount: 500000 });
    expect(programPayTarget({ kind: "one-on-one", oneOnOne: priced }, false)).toBeNull();
  });

  it("PricePanel is a server component and passes the server-side paymentsAvailable() check", () => {
    const source = readFileSync(new URL("../../components/page-blocks/PricePanel.tsx", import.meta.url), "utf8");
    expect(source).not.toMatch(/^\s*["']use client["']/);
    expect(source).toMatch(/programPayTarget\(\{ kind: "one-on-one"[^)]*\}, paymentsAvailable\(\)\)/);
    expect(source).not.toMatch(/PAYSTACK_/);
  });
});
