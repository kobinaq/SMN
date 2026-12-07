import { describe, expect, it } from "vitest";
import { trustedClientIp } from "@/lib/client-ip";

function req(headers: Record<string, string>) {
  return new Request("http://localhost/api", { headers });
}

const onVercel = { VERCEL: "1", VERCEL_ENV: "production" };

describe("trustedClientIp on Vercel", () => {
  it("uses x-real-ip", () => {
    expect(trustedClientIp(req({ "x-real-ip": "203.0.113.9" }), onVercel)).toBe("203.0.113.9");
  });

  it("ignores a spoofed x-forwarded-for", () => {
    const headers = { "x-real-ip": "203.0.113.9", "x-forwarded-for": "198.51.100.1, 203.0.113.9" };
    expect(trustedClientIp(req(headers), onVercel)).toBe("203.0.113.9");
  });

  it("returns unknown, not x-forwarded-for, when x-real-ip is missing", () => {
    expect(trustedClientIp(req({ "x-forwarded-for": "198.51.100.1" }), onVercel)).toBe("unknown");
  });

  it("treats VERCEL_ENV alone as Vercel", () => {
    expect(trustedClientIp(req({ "x-forwarded-for": "198.51.100.1" }), { VERCEL_ENV: "preview" })).toBe("unknown");
  });

  it("returns unknown for a garbage x-real-ip", () => {
    expect(trustedClientIp(req({ "x-real-ip": "not-an-ip" }), onVercel)).toBe("unknown");
  });
});

describe("trustedClientIp off Vercel", () => {
  it("uses the first x-forwarded-for hop, then x-real-ip, then unknown", () => {
    expect(trustedClientIp(req({ "x-forwarded-for": "203.0.113.9, 10.0.0.1" }), {})).toBe("203.0.113.9");
    expect(trustedClientIp(req({ "x-real-ip": "198.51.100.4" }), {})).toBe("198.51.100.4");
    expect(trustedClientIp(req({}), {})).toBe("unknown");
  });

  it("accepts IPv6 and rejects garbage", () => {
    expect(trustedClientIp(req({ "x-forwarded-for": "2001:db8::1" }), {})).toBe("2001:db8::1");
    expect(trustedClientIp(req({ "x-forwarded-for": "<script>" }), {})).toBe("unknown");
  });
});
