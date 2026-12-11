import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  readTurnstileToken,
  resetTurnstileWarning,
  TURNSTILE_VERIFY_URL,
  verifyTurnstile,
} from "@/lib/turnstile";

// Cloudflare's documented dummy secret that always passes. Test use only.
const SECRET = "1x0000000000000000000000000000000AA";

function fetchReturning(body: unknown, init: { status?: number } = {}) {
  return vi.fn(async () => new Response(JSON.stringify(body), { status: init.status ?? 200 }));
}

let warn: ReturnType<typeof vi.spyOn>;
let error: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  resetTurnstileWarning();
  warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  error = vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => vi.restoreAllMocks());

describe("verifyTurnstile with a secret", () => {
  const env = { TURNSTILE_SECRET_KEY: SECRET };

  it("passes when Cloudflare says success", async () => {
    const fetcher = fetchReturning({ success: true });
    expect(await verifyTurnstile({ token: "tok", remoteIp: "203.0.113.9" }, { fetch: fetcher, env })).toEqual({ ok: true });
    expect(fetcher).toHaveBeenCalledOnce();
  });

  it("posts the secret, token and trusted address to siteverify", async () => {
    const fetcher = fetchReturning({ success: true });
    await verifyTurnstile({ token: "tok", remoteIp: "203.0.113.9" }, { fetch: fetcher, env });
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(TURNSTILE_VERIFY_URL);
    expect(url).toBe("https://challenges.cloudflare.com/turnstile/v0/siteverify");
    expect(init.method).toBe("POST");
    const body = init.body as URLSearchParams;
    expect(body.get("secret")).toBe(SECRET);
    expect(body.get("response")).toBe("tok");
    expect(body.get("remoteip")).toBe("203.0.113.9");
  });

  it("omits remoteip when the address is unknown", async () => {
    const fetcher = fetchReturning({ success: true });
    await verifyTurnstile({ token: "tok", remoteIp: "unknown" }, { fetch: fetcher, env });
    const init = (fetcher.mock.calls[0] as unknown as [string, RequestInit])[1];
    expect((init.body as URLSearchParams).has("remoteip")).toBe(false);
  });

  it("fails with 400 turnstile_failed when Cloudflare says no", async () => {
    const fetcher = fetchReturning({ success: false, "error-codes": ["invalid-input-response"] });
    expect(await verifyTurnstile({ token: "bad" }, { fetch: fetcher, env })).toEqual({
      ok: false,
      code: "turnstile_failed",
      status: 400,
    });
  });

  it("fails without calling Cloudflare when the token is missing, blank, not a string or huge", async () => {
    for (const token of [undefined, null, "", "   ", 42, {}, "x".repeat(2049)]) {
      const fetcher = fetchReturning({ success: true });
      const result = await verifyTurnstile({ token }, { fetch: fetcher, env });
      expect(result).toEqual({ ok: false, code: "turnstile_failed", status: 400 });
      expect(fetcher).not.toHaveBeenCalled();
    }
  });

  it("rejects with 503 turnstile_unavailable on a network error, a non-2xx reply or non-JSON", async () => {
    const cases = [
      vi.fn(async () => {
        throw new Error("network down");
      }),
      fetchReturning({}, { status: 500 }),
      vi.fn(async () => new Response("<html>", { status: 200 })),
    ];
    for (const fetcher of cases) {
      expect(await verifyTurnstile({ token: "tok" }, { fetch: fetcher as unknown as typeof fetch, env })).toEqual({
        ok: false,
        code: "turnstile_unavailable",
        status: 503,
      });
    }
  });

  it("never logs the secret or the token", async () => {
    await verifyTurnstile({ token: "secret-token-value" }, { fetch: fetchReturning({ success: false, "error-codes": ["x"] }), env });
    await verifyTurnstile({ token: "secret-token-value" }, { fetch: vi.fn(async () => { throw new Error("down"); }), env });
    const logged = JSON.stringify([...warn.mock.calls, ...error.mock.calls]);
    expect(logged).not.toContain(SECRET);
    expect(logged).not.toContain("secret-token-value");
  });
});

describe("verifyTurnstile without a secret", () => {
  it.each([
    ["production", { VERCEL_ENV: "production" }],
    ["preview", { VERCEL_ENV: "preview" }],
    ["local", {}],
    ["blank secret", { VERCEL_ENV: "production", TURNSTILE_SECRET_KEY: "  " }],
  ])("skips verification in %s and does not call Cloudflare", async (_name, env) => {
    const fetcher = fetchReturning({ success: false });
    expect(await verifyTurnstile({ token: undefined }, { fetch: fetcher, env })).toEqual({ ok: true, skipped: true });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("warns once, naming only the variable", async () => {
    await verifyTurnstile({ token: "a" }, { env: {} });
    await verifyTurnstile({ token: "b" }, { env: {} });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toContain("TURNSTILE_SECRET_KEY");
  });
});

describe("readTurnstileToken", () => {
  it("reads turnstileToken or cf-turnstile-response and ignores other bodies", () => {
    expect(readTurnstileToken({ turnstileToken: "a" })).toBe("a");
    expect(readTurnstileToken({ "cf-turnstile-response": "b" })).toBe("b");
    expect(readTurnstileToken({ turnstileToken: "a", "cf-turnstile-response": "b" })).toBe("a");
    expect(readTurnstileToken(null)).toBeUndefined();
    expect(readTurnstileToken([])).toBeUndefined();
    expect(readTurnstileToken("x")).toBeUndefined();
  });
});
