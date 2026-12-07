import type { MetadataRoute } from "next";
import { agencyEnabled, eventsEnabled } from "@/lib/features";
import { normalizeSiteUrl, site } from "@/lib/site";
import { getBlogPosts } from "@/lib/blog";
import { getEventCalendar } from "@/lib/events";
import { getResourceLibrary } from "@/lib/resources";
import { loadCatalogue, resolveCourseRows } from "@/lib/programs/public-courses";

const staticRoutes = [
  "/",
  "/about",
  "/programs",
  "/programs/cohorts",
  "/programs/one-on-one",
  "/programs/specialized-marketing-workshops",
  "/resources",
  "/partnerships",
  ...(agencyEnabled ? ["/agency"] : []),
  "/apply",
  "/contact",
  "/privacy",
  "/terms",
];

/** Fixed date for marketing static pages (not stamped as "today" on every request). */
const STATIC_LAST_MODIFIED = new Date("2026-10-01T00:00:00.000Z");

function toLastModified(value?: string | null): Date | undefined {
  if (!value) return undefined;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = normalizeSiteUrl(site.url);

  const [posts, resources, events, catalogue] = await Promise.all([
    getBlogPosts().catch(() => []),
    getResourceLibrary().catch(() => []),
    eventsEnabled ? getEventCalendar().catch(() => []) : Promise.resolve([]),
    loadCatalogue(),
  ]);

  const paths = [
    ...staticRoutes,
    ...resolveCourseRows(catalogue).map((row) => `/programs/cohorts/${row.course.slug}`),
    ...(eventsEnabled ? ["/events"] : []),
  ];

  const staticEntries: MetadataRoute.Sitemap = paths.map((path) => ({
    url: `${base}${path}`,
    lastModified: STATIC_LAST_MODIFIED,
    changeFrequency: path === "/" || path === "/apply" ? "weekly" : "monthly",
    priority:
      path === "/"
        ? 1
        : path === "/apply" || path.startsWith("/programs")
          ? 0.9
          : 0.6,
  }));

  const postEntries: MetadataRoute.Sitemap = posts
    .filter((post) => Boolean(post.slug))
    .map((post) => ({
      url: `${base}/resources/${post.slug}`,
      lastModified: toLastModified(post.updatedAt) ?? toLastModified(post.date) ?? STATIC_LAST_MODIFIED,
      changeFrequency: "monthly",
      priority: 0.5,
    }));

  const resourceEntries: MetadataRoute.Sitemap = resources
    .filter((resource) => Boolean(resource.slug))
    .map((resource) => ({
      url: `${base}/resources/${resource.slug}`,
      lastModified: toLastModified(resource.updatedAt) ?? STATIC_LAST_MODIFIED,
      changeFrequency: "monthly",
      priority: 0.5,
    }));

  const eventEntries: MetadataRoute.Sitemap = events
    .filter((event) => Boolean(event.slug))
    .map((event) => ({
      url: `${base}/events/${event.slug}`,
      lastModified:
        toLastModified(event.updatedAt) ?? toLastModified(event.date) ?? STATIC_LAST_MODIFIED,
      changeFrequency: "monthly",
      priority: 0.5,
    }));

  return [...staticEntries, ...postEntries, ...resourceEntries, ...eventEntries];
}
