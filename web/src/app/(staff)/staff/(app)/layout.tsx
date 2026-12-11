import { PortalShell } from "@/components/portal/PortalShell";
import { SchemaDriftBanner } from "@/components/staff/SchemaDriftBanner";
import type { StaffLinkInput } from "@/components/portal/nav-config";
import { requireStaff, staffDisplayName, staffRoleLabel } from "@/lib/auth/staff";
import { getPayloadClient } from "@/lib/payload";
import { getAdminWorkspaceBadges } from "@/lib/admin-dashboard";
import { probeSchema } from "@/lib/staff/data-health";
import { isPageEditorEnabled } from "@/lib/page-editor";
import { canStaff, staffRole } from "@/lib/staff-permissions";

export default async function StaffAppLayout({ children }: { children: React.ReactNode }) {
  const staff = await requireStaff([], "/staff");
  const payload = await getPayloadClient();
  const badges = await getAdminWorkspaceBadges(payload, staff);
  // Cached probe: tells every staff page at once when the database is behind
  // the code, instead of each one failing separately with a stripped message.
  const missingCollections = await probeSchema(payload).catch(() => []);
  const role = staffRole(staff);
  const badgeFor = (...parts: string[]) =>
    badges.find((item) => parts.some((part) => item.href.includes(part) || item.href === part))?.count;

  const links: StaffLinkInput[] = [{ href: "/staff", label: "Today", count: badgeFor("/admin", "/staff") }];

  if (canStaff(staff, "learning", "content", "support")) {
    links.push({
      href: "/staff/learning",
      label: "Learning",
      count: badgeFor("course-builder", "learning"),
      children: [
        { href: "/staff/learning/self-paced", label: "Self-paced courses" },
        { href: "/staff/learning/cohorts", label: "Cohorts" },
      ],
    });
  }
  if (canStaff(staff, "support", "learning", "mentorship", "analyst")) {
    links.push({ href: "/staff/members", label: "People" });
  }
  if (canStaff(staff, "mentorship", "support")) {
    links.push({ href: "/staff/mentorship", label: "Mentorship", count: badgeFor("mentorship") });
  }
  if (canStaff(staff, "opportunity", "support")) {
    links.push({ href: "/staff/opportunities", label: "Jobs", count: badgeFor("opportunity") });
  }
  if (canStaff(staff, "learning", "support")) {
    links.push({ href: "/staff/certificates", label: "Certificates", count: badgeFor("certificate") });
  }
  if (canStaff(staff, "content", "support", "analyst")) {
    links.push({ href: "/staff/events", label: "Events" });
  }

  if (canStaff(staff, "content", "support", "analyst", "learning")) {
    links.push({ href: "/staff/applications", label: "Applications" });
  }
  if (canStaff(staff, "content", "support", "analyst")) {
    links.push({ href: "/staff/enquiries", label: "Enquiries" });
  }
  if (canStaff(staff, "support", "analyst")) {
    links.push({ href: "/staff/payments", label: "Payments" }, { href: "/staff/enrollments", label: "Enrollments" });
  }

  if (canStaff(staff, "content", "analyst")) {
    links.push(
      { href: "/staff/content/posts", label: "Posts" },
      { href: "/staff/content/resources", label: "Resources" },
      { href: "/staff/content/media", label: "Media" },
      { href: "/staff/website/stories", label: "Stories" },
      { href: "/staff/website/settings", label: "Site settings" },
    );
    if (isPageEditorEnabled()) {
      links.push({ href: "/admin/collections/pages", label: "Page editor" });
    }
  } else if (canStaff(staff, "learning")) {
    links.push(
      { href: "/staff/content/resources", label: "Resources" },
      { href: "/staff/content/media", label: "Media" },
    );
  }

  if (canStaff(staff, "support", "analyst") || role === "super-admin") {
    links.push(
      { href: "/staff/system/users", label: "Staff users" },
      { href: "/staff/system/ai", label: "AI activity" },
      { href: "/staff/system/audit", label: "Audit log" },
    );
  }

  links.push({ href: "/staff/account", label: "Account" });

  return (
    <PortalShell
      variant="staff"
      identity={{
        name: staffDisplayName(staff),
        subtitle: staffRoleLabel(staff),
      }}
      staffLinks={links}
      maxWidth="7xl"
    >
      <SchemaDriftBanner missing={missingCollections} />
      {children}
    </PortalShell>
  );
}
