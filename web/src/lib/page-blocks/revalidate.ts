/** Public route a CMS page slug renders at. "home" is the root, "cohorts" lives under /programs. */
const ROUTE_OVERRIDES: Record<string, string> = { home: "/", cohorts: "/programs/cohorts" };

export function pageSlugToRoute(slug: string): string {
  return ROUTE_OVERRIDES[slug] ?? `/${slug}`;
}

type PageDoc = { slug?: string | null; _status?: string | null } | null | undefined;

/**
 * Pages afterChange hook. Revalidates the public route when the doc is published, and when it
 * was published and no longer is (unpublish), so the code fallback shows again. Also covers a
 * renamed slug. Never throws: seeds and scripts run outside a Next request context, and
 * next/cache is loaded lazily because Payload CLI scripts load this config in plain Node.
 */
export async function revalidatePageRoutes({ doc, previousDoc }: { doc: PageDoc; previousDoc?: PageDoc }): Promise<void> {
  const touched = doc?._status === "published" || previousDoc?._status === "published";
  if (!touched) return;
  const slugs = new Set([doc?.slug, previousDoc?.slug].filter((s): s is string => typeof s === "string" && s.length > 0));
  for (const slug of slugs) {
    try {
      const { revalidatePath } = await import("next/cache");
      revalidatePath(pageSlugToRoute(slug));
    } catch {
      // No Next request or static generation store (seeds, scripts). Nothing to revalidate.
    }
  }
}
