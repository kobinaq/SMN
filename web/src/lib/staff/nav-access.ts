/**
 * Who may open the staff Enquiries and Account pages. The pages pass these
 * lists to requireStaff, and the sidebar uses the same lists, so a link is
 * shown exactly when the page would open. super-admin always passes; an empty
 * list means any signed-in staff user.
 */
import { canStaff, staffRole, type StaffRole } from "@/lib/staff-permissions";

type StaffUser = Parameters<typeof canStaff>[0];

export const STAFF_ENQUIRIES_ROLES: StaffRole[] = ["content", "support", "analyst"];
/** Account is open to every staff role, as requireStaff([]) allows today. */
export const STAFF_ACCOUNT_ROLES: StaffRole[] = [];

function allowed(staff: StaffUser, roles: StaffRole[]): boolean {
  if (roles.length === 0) return staffRole(staff) !== null;
  return canStaff(staff, ...roles);
}

export type StaffNavLink = { href: string; label: string };

export function canSeeStaffEnquiries(staff: StaffUser): boolean {
  return allowed(staff, STAFF_ENQUIRIES_ROLES);
}

export function canSeeStaffAccount(staff: StaffUser): boolean {
  return allowed(staff, STAFF_ACCOUNT_ROLES);
}
