import { Suspense } from "react";
import { AuthShell } from "@/components/auth/AuthShell";
import { StaffResetPasswordForm } from "@/components/staff/StaffResetPasswordForm";
import { shouldBounceSignedInStaff } from "@/lib/auth/password-reset";
import { getStaff } from "@/lib/auth/staff";
import { pageTitle } from "@/lib/brand";
import { redirect } from "next/navigation";

export const metadata = { title: pageTitle("Set a new staff password", { staff: true }) };

export const dynamic = "force-dynamic";
export default async function StaffResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const { token } = await searchParams;
  const staff = await getStaff();
  // A signed-in admin who opens the emailed link must still reach the form;
  // bouncing them to /staff made the link look dead.
  if (staff && shouldBounceSignedInStaff(token)) redirect("/staff");

  return (
    <AuthShell title="Set a new password" subtitle="Choose a new password for your TSA staff account.">
      <Suspense fallback={<div className="h-40 animate-pulse rounded-2xl bg-white/5" />}>
        <StaffResetPasswordForm />
      </Suspense>
    </AuthShell>
  );
}
