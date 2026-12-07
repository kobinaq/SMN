import { describe, expect, it, vi } from "vitest";
import { guardLegacyForm, hasJsonContentType } from "@/lib/forms/guard";

function post(body: string, contentType: string | null = "application/json") {
  return new Request("http://localhost/api/forms/newsletter", {
    method: "POST",
    headers: contentType ? { "content-type": contentType } : {},
    body,
  });
}

const okDeps = () => ({
  clientIp: () => "203.0.113.9",
  limit: vi.fn(async () => ({ ok: true as const })),
  verifyTurnstile: vi.fn(async () => ({ ok: true as const })),
});

describe("hasJsonContentType", () => {
  it("accepts only application/json", () => {
    expect(hasJsonContentType(post("{}", "application/json; charset=utf-8"))).toBe(true);
    expect(hasJsonContentType(post("{}", "text/plain"))).toBe(false);
    expect(hasJsonContentType(post("{}", null))).toBe(false);
    expect(hasJsonContentType(post("{}", "application/jsonp"))).toBe(false);
  });
});

describe("guardLegacyForm", () => {
  it("returns the body when every check passes", async () => {
    const deps = okDeps();
    const result = await guardLegacyForm(post('{"email":"a@b.co","turnstileToken":"t"}'), "newsletter", deps);
    expect(result).toEqual({ ok: true, body: { email: "a@b.co", turnstileToken: "t" } });
    expect(deps.limit).toHaveBeenCalledWith(expect.objectContaining({ key: "newsletter:203.0.113.9" }));
    expect(deps.verifyTurnstile).toHaveBeenCalledWith({ token: "t", remoteIp: "203.0.113.9" });
  });

  it.each([
    ["text/plain", "{}", 415, "unsupported_media_type"],
    ["application/json", "{oops", 400, "invalid_json"],
  ])("rejects %s with %i %s before Turnstile", async (type, body, status, code) => {
    const deps = okDeps();
    const result = await guardLegacyForm(post(body, type), "contact", deps);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.response.status).toBe(status);
      expect((await result.response.json()).code).toBe(code);
    }
    expect(deps.verifyTurnstile).not.toHaveBeenCalled();
  });

  it("returns 429 with Retry-After before parsing or verifying", async () => {
    const deps = { ...okDeps(), limit: vi.fn(async () => ({ ok: false as const, retryAfterSec: 30 })) };
    const result = await guardLegacyForm(post("{}"), "contact", deps);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.response.status).toBe(429);
      expect(result.response.headers.get("Retry-After")).toBe("30");
    }
    expect(deps.verifyTurnstile).not.toHaveBeenCalled();
  });

  it("returns 400 turnstile_failed and 503 turnstile_unavailable", async () => {
    const failed = await guardLegacyForm(post("{}"), "contact", {
      ...okDeps(),
      verifyTurnstile: async () => ({ ok: false, code: "turnstile_failed", status: 400 }),
    });
    const unavailable = await guardLegacyForm(post("{}"), "contact", {
      ...okDeps(),
      verifyTurnstile: async () => ({ ok: false, code: "turnstile_unavailable", status: 503 }),
    });
    expect(!failed.ok && failed.response.status).toBe(400);
    expect(!unavailable.ok && unavailable.response.status).toBe(503);
  });
});
