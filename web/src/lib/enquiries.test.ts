import { describe, expect, it, vi } from "vitest";
import * as clientModule from "@/lib/enquiries";
import {
  enquiryErrorMessage,
  enquiryStatusCopy,
  submitEnquiry,
  validateEnquiry,
  type EnquiryPayload,
} from "@/lib/enquiries";
import * as serverOptions from "@/lib/enquiries/options";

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

describe("validateEnquiry", () => {
  it("accepts a newsletter with email only", () => {
    expect(validateEnquiry(newsletter)).toEqual({});
  });

  it("requires name and message for every type except newsletter", () => {
    const errors = validateEnquiry({ type: "contact", email: "ada@example.com" });
    expect(errors.name?.[0]).toMatch(/name/i);
    expect(errors.message?.[0]).toMatch(/message/i);
  });

  it("enforces the locked max lengths", () => {
    const errors = validateEnquiry({
      type: "partnership",
      email: "ada@example.com",
      name: "n".repeat(121),
      message: "m".repeat(5001),
      phone: "1".repeat(41),
      organisation: "o".repeat(161),
      sourcePage: "/".repeat(301),
    });
    expect(errors.name?.[0]).toMatch(/120/);
    expect(errors.message?.[0]).toMatch(/5000/);
    expect(errors.phone?.[0]).toMatch(/40/);
    expect(errors.organisation?.[0]).toMatch(/160/);
    expect(errors.sourcePage?.[0]).toMatch(/300/);
  });
});

describe("submitEnquiry", () => {
  it("does not call the network when the payload is invalid", async () => {
    const fetcher = vi.fn();
    const result = await submitEnquiry({ type: "contact", email: "not-an-email" }, fetcher);
    expect(result.ok).toBe(false);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("posts the locked shape and treats 201 and 200 as success", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(201, { ok: true, id: "enq_1" }))
      .mockResolvedValueOnce(jsonResponse(200, { ok: true }));

    const created = await submitEnquiry(
      { type: "one-on-one-training", email: "ada@example.com", name: "Ada", message: "Hello there", website: "" },
      fetcher,
    );
    expect(created).toEqual({ ok: true, id: "enq_1" });

    const body = JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body));
    expect(fetcher.mock.calls[0]?.[0]).toBe("/api/enquiries");
    expect(body).toMatchObject({
      type: "one-on-one-training",
      email: "ada@example.com",
      name: "Ada",
      message: "Hello there",
      website: "",
    });

    const existing = await submitEnquiry(newsletter, fetcher);
    expect(existing).toEqual({ ok: true });
  });

  it("returns field errors, rate limits, and server errors", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse(400, { ok: false, error: "validation_error", fieldErrors: { email: ["Already used"] } }),
      )
      .mockResolvedValueOnce(jsonResponse(400, { error: "invalid_json" }))
      .mockResolvedValueOnce(jsonResponse(429, { error: "rate_limited" }))
      .mockResolvedValueOnce(jsonResponse(500, { error: "server_error" }));

    const invalid = await submitEnquiry(newsletter, fetcher);
    expect(invalid).toEqual({
      ok: false,
      error: "validation_error",
      fieldErrors: { email: ["Already used"] },
    });
    expect(await submitEnquiry(newsletter, fetcher)).toEqual({ ok: false, error: "invalid_json" });
    expect(await submitEnquiry(newsletter, fetcher)).toEqual({ ok: false, error: "rate_limited" });
    expect(await submitEnquiry(newsletter, fetcher)).toEqual({ ok: false, error: "server_error" });
  });
});

describe("shared enquiry type list", () => {
  it("is one list for the browser helper and the server", () => {
    expect(clientModule.enquiryTypes).toBe(serverOptions.enquiryTypes);
    expect([...clientModule.enquiryTypes]).toEqual([
      "programme-social-media-marketing",
      "cohort-application",
      "one-on-one-training",
      "organisational-training",
      "partnership",
      "contact",
      "newsletter",
    ]);
  });

  it("lets the client validate a cohort application", () => {
    const errors = validateEnquiry({
      type: "cohort-application",
      email: "ada@example.com",
      name: "Ada",
      message: "Please enrol me.",
    });
    expect(errors.type).toBeUndefined();
  });
});

describe("submitEnquiry and Turnstile", () => {
  it("sends the token as turnstileToken only when there is one", async () => {
    const fetcher = vi.fn().mockResolvedValue(jsonResponse(201, { ok: true }));
    await submitEnquiry({ ...newsletter, turnstileToken: " tok " }, fetcher);
    const first = JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body));
    expect(fetcher.mock.calls[0]?.[1]?.headers).toMatchObject({ "Content-Type": "application/json" });
    expect(first.turnstileToken).toBe("tok");
    await submitEnquiry({ ...newsletter, turnstileToken: "  " }, fetcher);
    expect(JSON.parse(String(fetcher.mock.calls[1]?.[1]?.body))).not.toHaveProperty("turnstileToken");
    await submitEnquiry(newsletter, fetcher);
    expect(JSON.parse(String(fetcher.mock.calls[2]?.[1]?.body))).not.toHaveProperty("turnstileToken");
  });

  it("maps turnstile_failed and turnstile_unavailable to their messages; 415 is unavailable", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(400, { ok: false, error: "turnstile_failed" }))
      .mockResolvedValueOnce(jsonResponse(503, { ok: false, error: "turnstile_unavailable" }))
      .mockResolvedValueOnce(jsonResponse(415, { ok: false, error: "unsupported_media_type" }));
    const failed = await submitEnquiry(newsletter, fetcher);
    expect(failed).toEqual({ ok: false, error: "turnstile_failed" });
    if (!failed.ok) expect(enquiryErrorMessage(failed)).toBe(enquiryStatusCopy.verification);
    const unavailable = await submitEnquiry(newsletter, fetcher);
    expect(unavailable).toEqual({ ok: false, error: "turnstile_unavailable" });
    if (!unavailable.ok) {
      expect(enquiryErrorMessage(unavailable)).toBe(enquiryStatusCopy.turnstileUnavailable);
    }
    expect(enquiryStatusCopy.turnstileUnavailable).toBe(
      "Verification is temporarily unavailable, please try again shortly.",
    );
    expect(await submitEnquiry(newsletter, fetcher)).toEqual({ ok: false, error: "unavailable" });
  });
});
