import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { resetPasswordEmail, resetPasswordUrl, shouldBounceSignedInStaff } from "./password-reset";

const site = "https://www.thinksocialacademy.com";
const token = "ab12cd34ef56ab12cd34ef56ab12cd34ef56ab12";

describe("resetPasswordUrl", () => {
  it("points staff at the staff reset page on the public site, with no /admin prefix", () => {
    expect(resetPasswordUrl("staff", token, site)).toBe(`${site}/staff/reset-password?token=${token}`);
  });

  it("points members at the member reset page", () => {
    expect(resetPasswordUrl("member", token, site)).toBe(`${site}/reset-password?token=${token}`);
  });

  it("tolerates a trailing slash on the site URL and encodes the token", () => {
    expect(resetPasswordUrl("staff", "a b&c", `${site}/`)).toBe(`${site}/staff/reset-password?token=a%20b%26c`);
  });

  it("uses the configured site URL by default", () => {
    expect(resetPasswordUrl("staff", token)).toMatch(/^https?:\/\/[^/]+\/staff\/reset-password\?token=/);
  });
});

describe("resetPasswordEmail", () => {
  it("puts the exact link on its own line and says how long it lasts", () => {
    const url = resetPasswordUrl("staff", token, site);
    const { subject, text } = resetPasswordEmail("staff", url);
    expect(subject).toBe("Reset your TSA staff password");
    expect(text.split("\n")).toContain(url);
    expect(text).toContain("expires in 1 hour");
    expect(text).toContain("only the newest email works");
  });
});

describe("shouldBounceSignedInStaff", () => {
  it("lets a signed-in admin through when the page has a token", () => {
    expect(shouldBounceSignedInStaff(token)).toBe(false);
    expect(shouldBounceSignedInStaff([token])).toBe(false);
  });

  it("still sends a signed-in admin to the dashboard when there is no token", () => {
    expect(shouldBounceSignedInStaff(undefined)).toBe(true);
    expect(shouldBounceSignedInStaff("  ")).toBe(true);
  });

  it("is what the staff reset page uses", () => {
    const page = readFileSync(new URL("../../app/(staff)/staff/(auth)/reset-password/page.tsx", import.meta.url), "utf8");
    expect(page).toContain("shouldBounceSignedInStaff(token)");
  });
});

describe("forgot-password routes", () => {
  it.each([
    ["(staff)/api/staff-auth", "staff"],
    ["(portal)/api/member-auth", "member"],
  ])("%s builds the link with resetPasswordUrl", (dir, audience) => {
    const route = readFileSync(new URL(`../../app/${dir}/forgot-password/route.ts`, import.meta.url), "utf8");
    expect(route).toContain(`resetPasswordUrl("${audience}", token)`);
  });
});
