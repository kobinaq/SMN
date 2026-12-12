import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildStaffNavGroups } from "@/components/portal/nav-config";
import { canSeeStaffAccount, canSeeStaffEnquiries, staffPaymentsNavLinks } from "@/lib/staff/nav-access";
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

/** Links as the sidebar renders them, with Enquiries and Account gated like the layout. */
function sidebarHrefsWithNewLinks(role: string): string[] {
  const staff = user(role);
  const links = [{ href: "/staff", label: "Today" }, ...staffPaymentsNavLinks(staff)];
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
    const hrefs = sidebarHrefsWithNewLinks(role);
    expect(hrefs.includes("/staff/enquiries")).toBe(enquiries);
    expect(hrefs).toContain("/staff/account");
  });

  it("shows neither link to a non-staff user", () => {
    expect(canSeeStaffEnquiries({ collection: "members" } as never)).toBe(false);
    expect(canSeeStaffAccount(null)).toBe(false);
  });

  it("uses the same role lists as the Enquiries and Account pages", () => {
    const read = (p: string) => readFileSync(new URL(`../../app/(staff)/staff/(app)/${p}`, import.meta.url), "utf8");
    expect(read("enquiries/page.tsx")).toContain('requireStaff(STAFF_ENQUIRIES_ROLES, "/staff/enquiries")');
    expect(read("enquiries/[id]/page.tsx")).toContain('requireStaff(STAFF_ENQUIRIES_ROLES, "/staff/enquiries")');
    expect(read("account/page.tsx")).toContain('requireStaff(STAFF_ACCOUNT_ROLES, "/staff/account")');
  });
});

describe("staff sidebar Page editor link", () => {
  const siteLinks = [
    { href: "/staff/content/posts", label: "Posts" },
    { href: "/staff/website/settings", label: "Site settings" },
    { href: "/admin/collections/pages", label: "Page editor" },
  ];

  it("keeps Page editor as its own Site item, right after Site settings", () => {
    const site = buildStaffNavGroups(siteLinks).find((group) => group.heading === "Site");
    const hrefs = site?.items.map((item) => item.href) ?? [];
    expect(hrefs).toEqual(["/staff/content/posts", "/staff/website/settings", "/admin/collections/pages"]);
    expect(site?.items.find((item) => item.href === "/staff/website/settings")?.children).toBeUndefined();
  });

  it("is added by the staff layout only when the page editor is enabled", () => {
    const layout = readFileSync("src/app/(staff)/staff/(app)/layout.tsx", "utf8");
    expect(layout).toMatch(/isPageEditorEnabled\(\)\)\s*\{\s*links\.push\(\{ href: "\/admin\/collections\/pages"/);
  });
});
