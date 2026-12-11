import { beforeEach, describe, expect, it, vi } from "vitest";

// Paystack is never called for real, and marking handled must not touch it at all.
const paystackRefund = vi.fn();
const paystackVerify = vi.fn();
vi.mock("@/lib/payments/paystack", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/payments/paystack")>()),
  paystackRefund: (...args: unknown[]) => paystackRefund(...args),
  paystackVerify: (...args: unknown[]) => paystackVerify(...args),
}));

const { handleRefund } = await import("@/lib/payments/handle-refund");

const NOW = new Date("2026-12-11T10:00:00.000Z");
const staffWith = (role: string) => ({ id: 5, collection: "users", role });

function setup(payment: Record<string, unknown> | null, role: string | null = "support") {
  const markHandled = vi.fn(async () => true);
  const audit = vi.fn(async () => {});
  const findPayment = vi.fn(async () => payment);
  const deps = { staff: role ? staffWith(role) : null, findPayment, markHandled, audit, now: () => NOW };
  return { deps, markHandled, audit, findPayment };
}

const needsRefund = { id: 9, status: "needs_refund" };

beforeEach(() => {
  paystackRefund.mockReset();
  paystackVerify.mockReset();
});

describe("handleRefund", () => {
  it("401s without a staff user", async () => {
    const { deps } = setup(needsRefund, null);
    expect((await handleRefund(deps, "9", { note: "done" })).status).toBe(401);
  });

  it.each(["analyst", "learning", "content"])("403s for %s and writes nothing", async (role) => {
    const { deps, markHandled, findPayment } = setup(needsRefund, role);
    const result = await handleRefund(deps, "9", { note: "done" });
    expect(result.status).toBe(403);
    expect(findPayment).not.toHaveBeenCalled();
    expect(markHandled).not.toHaveBeenCalled();
  });

  it.each([{}, { note: "" }, { note: "   " }, { note: "x".repeat(1001) }, null])("400s for a bad note %j", async (body) => {
    const { deps, markHandled } = setup(needsRefund);
    expect((await handleRefund(deps, "9", body)).status).toBe(400);
    expect(markHandled).not.toHaveBeenCalled();
  });

  it("404s for a missing payment or a bad id", async () => {
    expect((await handleRefund(setup(null).deps, "9", { note: "ok" })).status).toBe(404);
    expect((await handleRefund(setup(needsRefund).deps, "abc", { note: "ok" })).status).toBe(404);
  });

  it("409s when already handled", async () => {
    const { deps, markHandled } = setup({ ...needsRefund, handledAt: "2026-12-01T00:00:00.000Z" });
    expect((await handleRefund(deps, "9", { note: "again" })).status).toBe(409);
    expect(markHandled).not.toHaveBeenCalled();
  });

  it("409s when the payment is not needs_refund", async () => {
    for (const status of ["success", "initialized", "failed", "refunded"]) {
      const { deps, markHandled } = setup({ id: 9, status });
      expect((await handleRefund(deps, "9", { note: "ok" })).status).toBe(409);
      expect(markHandled).not.toHaveBeenCalled();
    }
  });

  it("409s when a concurrent click wins the conditional write", async () => {
    const { deps, audit } = setup(needsRefund);
    deps.markHandled = vi.fn(async () => false);
    expect((await handleRefund(deps, "9", { note: "ok" })).status).toBe(409);
    expect(audit).not.toHaveBeenCalled();
  });

  it.each(["support", "super-admin"])("records who, when and the note for %s, with no Paystack call", async (role) => {
    const { deps, markHandled, audit } = setup(needsRefund, role);
    const result = await handleRefund(deps, "9", { note: "  Refunded in Paystack  " });
    expect(result).toEqual({ status: 200, body: { ok: true, handledAt: NOW.toISOString() } });
    expect(markHandled).toHaveBeenCalledWith(9, { handledAt: NOW.toISOString(), handledBy: 5, handledNote: "Refunded in Paystack" });
    expect(audit).toHaveBeenCalledWith(expect.objectContaining({ action: "payment.refund_handled", entityId: "9", reason: "Refunded in Paystack" }));
    expect(paystackRefund).not.toHaveBeenCalled();
    expect(paystackVerify).not.toHaveBeenCalled();
  });

  it("still succeeds when the audit write fails", async () => {
    const { deps } = setup(needsRefund);
    deps.audit = vi.fn(async () => {
      throw new Error("audit down");
    });
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await handleRefund(deps, "9", { note: "ok" })).status).toBe(200);
  });
});
