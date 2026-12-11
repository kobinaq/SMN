import Link from "next/link";
import { ChangePasswordForm } from "@/components/auth/ChangePasswordForm";
import { ProfileForm } from "@/components/app/ProfileForm";
import { ProfilePhoto } from "@/components/app/ProfilePhoto";
import { Card, PageHeader } from "@/components/ui/Surface";
import { requireMember } from "@/lib/auth/member";
import { pageTitle } from "@/lib/brand";

export const metadata = {
  title: pageTitle("Profile"),
};

export default async function ProfilePage() {
  const member = await requireMember("/app/profile");
  const avatar = typeof member.avatar === "object" && member.avatar ? member.avatar : null;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader title="Your profile" description="Keep your name right: it is the name printed on your certificates." />

      <Card>
        <h2 className="font-display text-xl text-text-1">Photo</h2>
        <div className="mt-4">
          <ProfilePhoto photoUrl={avatar?.url || ""} name={member.name || ""} />
        </div>
      </Card>

      <Card>
        <h2 className="font-display text-xl text-text-1">Your details</h2>
        <div className="mt-4">
          <ProfileForm
            initial={{
              name: member.name || "",
              location: member.location || "",
              linkedin: member.linkedin || "",
            }}
          />
        </div>
      </Card>

      <Card>
        <h2 className="font-display text-xl text-text-1">Email</h2>
        <p className="mt-2 text-sm text-text-1">{member.email}</p>
        <p className="mt-2 text-sm text-text-3">
          This is also how you sign in. Contact the team if it needs to change.
        </p>
      </Card>

      <Card>
        <div className="mb-4">
          <h2 className="font-display text-xl text-text-1">Change password</h2>
          <p className="mt-1 text-sm text-text-2">
            Enter your current password to set a new one. If you’ve forgotten it,{" "}
            <Link href="/forgot-password" className="text-accent hover:underline">
              reset it here
            </Link>
            .
          </p>
        </div>
        <ChangePasswordForm endpoint="/api/member-auth/change-password" minLength={8} />
      </Card>
    </div>
  );
}
