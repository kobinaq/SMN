import Link from "next/link";
import { ChangePasswordForm } from "@/components/auth/ChangePasswordForm";
import { StaffPageHeader, StaffPanel } from "@/components/staff/ui";
import { STAFF_ACCOUNT_ROLES } from "@/lib/staff/nav-access";
import { requireStaff, staffDisplayName, staffRoleLabel } from "@/lib/auth/staff";
import { pageTitle } from "@/lib/brand";

export const metadata = { title: pageTitle("Account", { staff: true }) };

export default async function StaffAccountPage() {
  const staff = await requireStaff(STAFF_ACCOUNT_ROLES, "/staff/account");

  return (
    <div className="space-y-6">
      <StaffPageHeader
        eyebrow="Account"
        title="Your account"
        description={`${staffDisplayName(staff)} · ${staffRoleLabel(staff)} · ${staff.email}`}
      />
      <StaffPanel>
        <div className="mb-4">
          <h2 className="font-display text-xl text-text-1">Change password</h2>
          <p className="mt-1 text-sm text-text-2">
            Enter your current password to set a new one. If you’ve forgotten it,{" "}
            <Link href="/staff/forgot-password" className="text-accent hover:underline">
              reset it here
            </Link>
            .
          </p>
        </div>
        <ChangePasswordForm endpoint="/api/staff-auth/change-password" minLength={10} />
      </StaffPanel>
    </div>
  );
}
