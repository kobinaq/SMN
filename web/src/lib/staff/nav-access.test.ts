import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildStaffNavGroups } from "@/components/portal/nav-config";
import { staffPaymentsNavLinks } from "@/lib/staff/nav-access";
import { staffRoles } from "@/lib/staff-permissions";

const user = (role: string) => ({ collection: "users", role }) as never;

/** Links as the sidebar would render them: role-gated, then grouped by buildStaffNavGroups. */
function sidebarHrefs(role: string): string[] {
  const links = [{ href: "/staff", label: "Today" }, ...staffPaymentsNavLinks(user(role))];
  return buildStaffNavGroups(links).flatMap((group) => group.items.map((item) => item.href));
}

const ALL = ["/staff/payments", "/staff/payments/refunds", "/staff/enrollments"];

describe("staff sidebar links for Payments, Refunds and Enrollments", () => {
  it.each([
    ["super-admin", ALL],
    ["support", ALL],
    ["analyst", ALL],
    ["content", []],
    ["learning", []],
    ["mentorship", []],
    ["opportunity", []],
  ])("%s sees %j", (role, expected) => {
    expect(sidebarHrefs(role).filter((href) => ALL.includes(href))).toEqual(expected);
  });

  it("covers every staff role", () => {
    expect([...staffRoles].sort()).toEqual(
      ["analyst", "content", "learning", "mentorship", "opportunity", "super-admin", "support"].sort(),
    );
  });

  it("shows no payments links to a non-staff user", () => {
    expect(staffPaymentsNavLinks({ collection: "members", role: "support" } as never)).toEqual([]);
    expect(staffPaymentsNavLinks(null)).toEqual([]);
  });

  it("uses the same role lists as the pages", () => {
    const read = (p: string) => readFileSync(new URL(`../../app/(staff)/staff/(app)/${p}`, import.meta.url), "utf8");
    expect(read("payments/page.tsx")).toContain("requireStaff(STAFF_PAYMENTS_ROLES");
    expect(read("payments/[id]/page.tsx")).toContain("requireStaff(STAFF_PAYMENTS_ROLES");
    expect(read("payments/refunds/page.tsx")).toContain("requireStaff(STAFF_REFUNDS_ROLES");
    expect(read("enrollments/page.tsx")).toContain("requireStaff(STAFF_ENROLLMENTS_ROLES");
    expect(read("enrollments/[id]/page.tsx")).toContain("requireStaff(STAFF_ENROLLMENTS_ROLES");
  });
});
