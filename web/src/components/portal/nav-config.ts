import {
  Activity,
  Award,
  BookOpen,
  Calendar,
  FileText,
  FolderOpen,
  Image,
  Layers,
  LayoutDashboard,
  Pencil,
  ScrollText,
  Settings,
  Shield,
  UserRound,
  Users,
} from "@/components/ui/icons";
import type { PortalNavGroup, PortalNavItem } from "./types";

export function buildMemberNavGroups(): PortalNavGroup[] {
  return [
    {
      items: [
        { href: "/app", label: "My programs", icon: LayoutDashboard },
        { href: "/app/learning", label: "Learning", icon: BookOpen },
        { href: "/app/events", label: "Events", icon: Calendar },
      ],
    },
    {
      heading: "Grow",
      items: [
        { href: "/app/portfolio", label: "Portfolio", icon: FolderOpen },
        { href: "/app/certificates", label: "Certificates", icon: Award },
      ],
    },
    {
      heading: "Account",
      items: [{ href: "/app/profile", label: "Profile", icon: UserRound }],
    },
  ];
}

const staffIconByHref: Record<string, PortalNavItem["icon"]> = {
  "/staff": LayoutDashboard,
  "/staff/learning": BookOpen,
  "/staff/learning/self-paced": BookOpen,
  "/staff/learning/cohorts": Users,
  "/staff/members": Users,
  "/staff/certificates": Award,
  "/staff/events": Calendar,
  "/staff/applications": FileText,
  "/staff/content/posts": FileText,
  "/staff/content/resources": FolderOpen,
  "/staff/content/media": Image,
  "/staff/website/stories": ScrollText,
  "/staff/website/programs": Layers,
  "/staff/website/settings": Settings,
  "/admin/collections/pages": Pencil,
  "/staff/system/users": Shield,
  "/staff/system/ai": Activity,
  "/staff/system/audit": ScrollText,
};

const workHrefs = new Set([
  "/staff",
  "/staff/learning",
  "/staff/members",
  "/staff/certificates",
  "/staff/events",
  "/staff/applications",
  "/staff/enquiries",
  "/staff/payments",
  "/staff/payments/refunds",
  "/staff/enrollments",
]);

const siteHrefs = new Set([
  "/staff/content/posts",
  "/staff/content/resources",
  "/staff/content/media",
  "/staff/website/stories",
  "/staff/website/programs",
  "/staff/website/settings",
  // Page editor (Payload admin, off in production). The layout only adds it when enabled.
  "/admin/collections/pages",
]);

const teamHrefs = new Set([
  "/staff/account",
  "/staff/system/users",
  "/staff/system/ai",
  "/staff/system/audit",
]);

export type StaffLinkInput = {
  href: string;
  label: string;
  count?: number;
  children?: StaffLinkInput[];
};

function toNavItem(link: StaffLinkInput): PortalNavItem {
  return {
    href: link.href,
    label: link.label,
    icon: staffIconByHref[link.href] ?? FileText,
    badge: link.count,
    children: link.children?.map(toNavItem),
  };
}

/** Regroup flat role-gated staff links into Work / Site / Team. */
export function buildStaffNavGroups(links: StaffLinkInput[]): PortalNavGroup[] {
  const work = links.filter((link) => workHrefs.has(link.href)).map(toNavItem);
  const site = links.filter((link) => siteHrefs.has(link.href)).map(toNavItem);
  const team = links.filter((link) => teamHrefs.has(link.href)).map(toNavItem);

  const groups: PortalNavGroup[] = [{ heading: "Work", items: work }];
  if (site.length) groups.push({ heading: "Site", items: site });
  if (team.length) groups.push({ heading: "Team", items: team });
  return groups;
}
