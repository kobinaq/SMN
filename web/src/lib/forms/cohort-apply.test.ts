import { describe, expect, it, vi } from "vitest";
import { applicationEmailText, handleCohortApply, type CohortApplyDeps } from "@/lib/forms/cohort-apply";

const application = {
  name: "Ada Lovelace",
  email: "ada@example.com",
  phone: "+233200000000",
  country: "Accra, Ghana",
  role: "Analyst",
  level: "Beginner",
  goals: "I want to learn social media marketing.",
};

function request(body: unknown, contentType = "application/json") {
  return new Request("http://localhost/api/forms/cohort-apply", {
    method: "POST",
    headers: contentType ? { "content-type": contentType } : {},
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function deps(overrides: Partial<CohortApplyDeps> = {}): CohortApplyDeps {
  return {
    clientIp: () => "203.0.113.9",
    limit: vi.fn(async () => ({ ok: true as const })),
    verifyTurnstile: vi.fn(async () => ({ ok: true as const })),
    findMemberByEmail: vi.fn(async () => null),
    findOpenCourse: vi.fn(async () => "closed" as const),
    create: vi.fn(async () => undefined),
    opsAddress: vi.fn(async () => "ops@example.com"),
    siteName: vi.fn(async () => "Think Social Academy"),
    sendOps: vi.fn(async () => ({ sent: true })),
    sendConfirm: vi.fn(async () => undefined),
    ...overrides,
  };
}

describe("handleCohortApply", () => {
  it("stores a valid application and emails the team and the applicant", async () => {
    const hooks = deps();
    const response = await handleCohortApply(request(application), hooks);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, emailed: true });
    expect(hooks.create).toHaveBeenCalledOnce();
    expect(hooks.sendOps).toHaveBeenCalledOnce();
    expect(hooks.sendConfirm).toHaveBeenCalledWith(
      expect.objectContaining({ to: "ada@example.com" }),
    );
  });

  it("does not include the Turnstile token or the honeypot in the staff email", () => {
    const text = applicationEmailText({
      ...application,
      website: "",
    });
    expect(text).toContain("name: Ada Lovelace");
    expect(text).not.toContain("website");
    expect(text).not.toContain("turnstile");
  });

  it("returns 200 and writes nothing when the honeypot is filled, before Turnstile", async () => {
    const hooks = deps();
    const response = await handleCohortApply(request({ ...application, website: "https://spam.test" }), hooks);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    expect(hooks.verifyTurnstile).not.toHaveBeenCalled();
    expect(hooks.create).not.toHaveBeenCalled();
    expect(hooks.sendOps).not.toHaveBeenCalled();
  });

  it("returns 415 for a non-JSON content type before Turnstile", async () => {
    const hooks = deps();
    const response = await handleCohortApply(request(application, "text/plain"), hooks);
    expect(response.status).toBe(415);
    expect(await response.json()).toMatchObject({ code: "unsupported_media_type" });
    expect(hooks.verifyTurnstile).not.toHaveBeenCalled();
    expect(hooks.create).not.toHaveBeenCalled();
  });

  it("accepts application/json with a charset, which is what /apply sends", async () => {
    const hooks = deps();
    const response = await handleCohortApply(request(application, "application/json; charset=utf-8"), hooks);
    expect(response.status).toBe(200);
  });

  it("returns 400 invalid_json for a malformed body", async () => {
    const hooks = deps();
    const response = await handleCohortApply(request("{", "application/json"), hooks);
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: "invalid_json" });
    expect(hooks.verifyTurnstile).not.toHaveBeenCalled();
  });

  it("passes the token and the trusted address to Turnstile, accepting both field names", async () => {
    const hooks = deps();
    await handleCohortApply(request({ ...application, turnstileToken: "tok-1" }), hooks);
    expect(hooks.verifyTurnstile).toHaveBeenLastCalledWith({ token: "tok-1", remoteIp: "203.0.113.9" });
    await handleCohortApply(request({ ...application, "cf-turnstile-response": "tok-2" }), hooks);
    expect(hooks.verifyTurnstile).toHaveBeenLastCalledWith({ token: "tok-2", remoteIp: "203.0.113.9" });
  });

  it("returns 400 turnstile_failed and writes and sends nothing", async () => {
    const hooks = deps({
      verifyTurnstile: vi.fn(async () => ({ ok: false as const, code: "turnstile_failed" as const, status: 400 as const })),
    });
    const response = await handleCohortApply(request(application), hooks);
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: "turnstile_failed" });
    expect(hooks.create).not.toHaveBeenCalled();
    expect(hooks.findMemberByEmail).not.toHaveBeenCalled();
    expect(hooks.sendOps).not.toHaveBeenCalled();
    expect(hooks.sendConfirm).not.toHaveBeenCalled();
  });

  it("returns 503 turnstile_unavailable and writes and sends nothing", async () => {
    const hooks = deps({
      verifyTurnstile: vi.fn(async () => ({
        ok: false as const,
        code: "turnstile_unavailable" as const,
        status: 503 as const,
      })),
    });
    const response = await handleCohortApply(request(application), hooks);
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ code: "turnstile_unavailable" });
    expect(hooks.create).not.toHaveBeenCalled();
  });

  it("does not call Turnstile when rate limited", async () => {
    const hooks = deps({ limit: vi.fn(async () => ({ ok: false as const, retryAfterSec: 12 })) });
    const response = await handleCohortApply(request(application), hooks);
    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("12");
    expect(hooks.verifyTurnstile).not.toHaveBeenCalled();
    expect(hooks.create).not.toHaveBeenCalled();
  });

  it("runs rate limit, then Turnstile, then the database, then the emails", async () => {
    const calls: string[] = [];
    const hooks = deps({
      limit: vi.fn(async () => {
        calls.push("limit");
        return { ok: true as const };
      }),
      verifyTurnstile: vi.fn(async () => {
        calls.push("turnstile");
        return { ok: true as const };
      }),
      create: vi.fn(async () => {
        calls.push("create");
      }),
      sendOps: vi.fn(async () => {
        calls.push("ops");
        return { sent: true };
      }),
      sendConfirm: vi.fn(async () => {
        calls.push("confirm");
      }),
    });
    const response = await handleCohortApply(request({ ...application, turnstileToken: "tok" }), hooks);
    expect(response.status).toBe(200);
    expect(calls).toEqual(["limit", "turnstile", "create", "ops", "confirm"]);
  });

  it("validates after Turnstile and writes nothing on a validation error", async () => {
    const hooks = deps();
    const response = await handleCohortApply(request({ name: "Ada" }), hooks);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Invalid form data." });
    expect(hooks.verifyTurnstile).toHaveBeenCalledOnce();
    expect(hooks.create).not.toHaveBeenCalled();
  });

  it("refuses a closed course after Turnstile and does not create a row", async () => {
    const hooks = deps({ findOpenCourse: vi.fn(async () => "closed" as const) });
    const response = await handleCohortApply(request({ ...application, course: 9 }), hooks);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "That program is not open for applications." });
    expect(hooks.create).not.toHaveBeenCalled();
    expect(hooks.sendOps).not.toHaveBeenCalled();
  });

  it("links an open course and an existing member", async () => {
    const hooks = deps({
      findMemberByEmail: vi.fn(async () => ({ id: 4 })),
      findOpenCourse: vi.fn(async () => ({ id: 9 })),
    });
    await handleCohortApply(request({ ...application, course: 9 }), hooks);
    expect(hooks.create).toHaveBeenCalledWith(expect.objectContaining({ member: 4, course: 9 }));
  });

  it("still returns ok when the staff email does not send, and skips the confirmation", async () => {
    const hooks = deps({ sendOps: vi.fn(async () => ({ sent: false })) });
    const response = await handleCohortApply(request(application), hooks);
    expect(await response.json()).toEqual({ ok: true, emailed: false });
    expect(hooks.sendConfirm).not.toHaveBeenCalled();
  });
});
