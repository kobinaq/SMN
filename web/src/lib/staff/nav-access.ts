/**
 * Who may open the staff Payments, Refunds, Enrollments, Enquiries and Account
 * pages. The pages pass these lists to requireStaff, and the sidebar uses the
 * same lists, so a link is shown exactly when the page would open. super-admin
 * always passes; an empty list means any signed-in staff user.
 */
import { canUsePageEditor } from "@/lib/page-editor";
import { PROGRAMS_HREF, PROGRAMS_ROLES } from "@/lib/staff/programs";
import { canStaff, staffRole, type StaffRole } from "@/lib/staff-permissions";

type StaffUser = Parameters<typeof canStaff>[0];

export const STAFF_PAYMENTS_ROLES: StaffRole[] = ["support", "analyst"];
export const STAFF_REFUNDS_ROLES: StaffRole[] = ["support", "analyst"];
export const STAFF_ENROLLMENTS_ROLES: StaffRole[] = ["support", "analyst"];
export const STAFF_ENQUIRIES_ROLES: StaffRole[] = ["content", "support", "analyst"];
/** Account is open to every staff role, as requireStaff([]) allows today. */
export const STAFF_ACCOUNT_ROLES: StaffRole[] = [];

function allowed(staff: StaffUser, roles: StaffRole[]): boolean {
  if (roles.length === 0) return staffRole(staff) !== null;
  return canStaff(staff, ...roles);
}

export type StaffNavLink = { href: string; label: string };

/** Payments, Refunds and Enrollments links this staff user may see, in sidebar order. */
export function staffPaymentsNavLinks(staff: StaffUser): StaffNavLink[] {
  const links: StaffNavLink[] = [];
  if (canStaff(staff, ...STAFF_PAYMENTS_ROLES)) links.push({ href: "/staff/payments", label: "Payments" });
  if (canStaff(staff, ...STAFF_REFUNDS_ROLES)) links.push({ href: "/staff/payments/refunds", label: "Refunds" });
  if (canStaff(staff, ...STAFF_ENROLLMENTS_ROLES)) links.push({ href: "/staff/enrollments", label: "Enrollments" });
  return links;
}

export function canSeeStaffEnquiries(staff: StaffUser): boolean {
  return allowed(staff, STAFF_ENQUIRIES_ROLES);
}

export function canSeeStaffAccount(staff: StaffUser): boolean {
  return allowed(staff, STAFF_ACCOUNT_ROLES);
}

/**
 * The Page editor link, shown exactly when the editor would open for this user:
 * content staff and super-admin, outside production.
 */
export function staffPageEditorNavLinks(
  staff: StaffUser,
  env: Record<string, string | undefined> = process.env,
): StaffNavLink[] {
  return canUsePageEditor(staff, env) ? [{ href: "/admin/collections/pages", label: "Page editor" }] : [];
}

/** Programs and prices: the public catalogue, for the roles its pages allow. */
export function staffProgramsNavLinks(staff: StaffUser): StaffNavLink[] {
  return allowed(staff, [...PROGRAMS_ROLES]) ? [{ href: PROGRAMS_HREF, label: "Programs and prices" }] : [];
}
