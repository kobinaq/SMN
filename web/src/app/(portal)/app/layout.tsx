import { PortalShell } from "@/components/portal/PortalShell";
import { memberDisplayName, requireMember } from "@/lib/auth/member";

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const member = await requireMember("/app");
  const avatar = typeof member.avatar === "object" && member.avatar ? member.avatar : null;

  return (
    <PortalShell
      variant="member"
      identity={{
        name: memberDisplayName(member),
        avatarUrl: avatar?.url || undefined,
      }}
      maxWidth="6xl"
    >
      {children}
    </PortalShell>
  );
}
