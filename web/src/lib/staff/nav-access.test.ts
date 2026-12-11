import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildStaffNavGroups } from "@/components/portal/nav-config";
import { canSeeStaffAccount, canSeeStaffEnquiries } from "@/lib/staff/nav-access";
import { staffRoles } from "@/lib/staff-permissions";

const user = (role: string) => ({ collection: "users", role }) as never;

/** Mirrors the layout: it adds Enquiries for content/support/analyst and Account for every staff user. */
function sidebarHrefs(role: string): string[] {
  const staff = user(role);
  const links = [{ href: "/staff", label: "Today" }];
  if (canSeeStaffEnquiries(staff)) links.push({ href: "/staff/enquiries", label: "Enquiries" });
  if (canSeeStaffAccount(staff)) links.push({ href: "/staff/account", label: "Account" });
  return buildStaffNavGroups(links).flatMap((group) => group.items.map((item) => item.href));
}

describe("staff sidebar links for Enquiries and Account", () => {
  it.each([
    ["super-admin", true],
    ["content", true],
    ["support", true],
    ["analyst", true],
    ["learning", false],
    ["mentorship", false],
    ["opportunity", false],
  ])("%s sees Enquiries: %s; sees Account: yes", (role, enquiries) => {
    const hrefs = sidebarHrefs(role);
    expect(hrefs.includes("/staff/enquiries")).toBe(enquiries);
    expect(hrefs).toContain("/staff/account");
  });

  it("covers every staff role", () => {
    expect([...staffRoles].sort()).toEqual(
      ["analyst", "content", "learning", "mentorship", "opportunity", "super-admin", "support"].sort(),
    );
  });

  it("shows neither link to a non-staff user", () => {
    expect(canSeeStaffEnquiries({ collection: "members" } as never)).toBe(false);
    expect(canSeeStaffAccount(null)).toBe(false);
  });

  it("uses the same role lists as the pages", () => {
    const read = (p: string) => readFileSync(new URL(`../../app/(staff)/staff/(app)/${p}`, import.meta.url), "utf8");
    expect(read("enquiries/page.tsx")).toContain('requireStaff(STAFF_ENQUIRIES_ROLES, "/staff/enquiries")');
    expect(read("enquiries/[id]/page.tsx")).toContain('requireStaff(STAFF_ENQUIRIES_ROLES, "/staff/enquiries")');
    expect(read("account/page.tsx")).toContain('requireStaff(STAFF_ACCOUNT_ROLES, "/staff/account")');
  });
});
