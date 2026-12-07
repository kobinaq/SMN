import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { TurnstileWidget } from "@/components/forms/TurnstileWidget";
import { enquiryErrorMessage, enquiryStatusCopy, type EnquiryPayload } from "@/lib/enquiries";
import { getTurnstileSiteKey, submitEnquiryWithTurnstile } from "@/lib/turnstile";

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const newsletter: EnquiryPayload = {
  type: "newsletter",
  email: "ada@example.com",
  sourcePage: "/resources",
  website: "",
};

describe("getTurnstileSiteKey", () => {
  it("treats a missing or blank key as unset", () => {
    expect(getTurnstileSiteKey(undefined)).toBeUndefined();
    expect(getTurnstileSiteKey("")).toBeUndefined();
    expect(getTurnstileSiteKey("   ")).toBeUndefined();
  });

  it("returns a trimmed key when it is set", () => {
    expect(getTurnstileSiteKey("  site-key  ")).toBe("site-key");
  });
});

describe("TurnstileWidget", () => {
  it("renders nothing without a site key", () => {
    expect(renderToStaticMarkup(createElement(TurnstileWidget))).toBe("");
    expect(renderToStaticMarkup(createElement(TurnstileWidget, { siteKey: "" }))).toBe("");
    expect(renderToStaticMarkup(createElement(TurnstileWidget, { siteKey: "   " }))).toBe("");
  });

  it("renders a widget container when a site key is set", () => {
    const html = renderToStaticMarkup(createElement(TurnstileWidget, { siteKey: "site-key" }));
    expect(html).toContain("data-testid=\"turnstile-widget\"");
  });
});

describe("submitEnquiryWithTurnstile", () => {
  it("includes the token in the request body", async () => {
    const fetcher = vi.fn().mockResolvedValue(jsonResponse(201, { ok: true, id: "enq_1" }));
    const reset = vi.fn();
    const result = await submitEnquiryWithTurnstile(newsletter, {
      token: "tok_live",
      reset,
      fetcher,
    });
    expect(result).toEqual({ ok: true, id: "enq_1" });
    const body = JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body));
    expect(body.turnstileToken).toBe("tok_live");
    expect(reset).toHaveBeenCalledTimes(1);
  });

  it("shows the retry message and resets on turnstile_failed", async () => {
    const fetcher = vi.fn().mockResolvedValue(jsonResponse(400, { ok: false, error: "turnstile_failed" }));
    const reset = vi.fn();
    const result = await submitEnquiryWithTurnstile(newsletter, {
      token: "tok_used",
      reset,
      fetcher,
    });
    expect(result).toEqual({ ok: false, error: "turnstile_failed" });
    expect(result.ok).toBe(false);
    if (result.ok === false) {
      expect(enquiryErrorMessage(result)).toBe(enquiryStatusCopy.turnstileFailed);
    }
    expect(reset).toHaveBeenCalledTimes(1);
  });

  it("does not reset or post when client validation fails", async () => {
    const fetcher = vi.fn();
    const reset = vi.fn();
    const result = await submitEnquiryWithTurnstile(
      { type: "contact", email: "not-an-email" },
      { token: "tok_live", reset, fetcher },
    );
    expect(result.ok).toBe(false);
    expect(fetcher).not.toHaveBeenCalled();
    expect(reset).not.toHaveBeenCalled();
  });
});
