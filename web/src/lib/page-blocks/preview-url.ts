export const previewBreakpoints = [
  { label: "Phone", name: "phone", width: 390, height: 844 },
  { label: "Desktop", name: "desktop", width: 1440, height: 900 },
];

type Env = Record<string, string | undefined>;
type RequestLike = { headers?: { get(name: string): string | null }; url?: string } | null;

function trimmed(value: string | undefined): string {
  return (value || "").trim().replace(/\/+$/, "");
}

function originOf(value: string): string {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.origin : "";
  } catch {
    return "";
  }
}

/** Origin the admin was loaded from. Forwarded headers win because Vercel terminates TLS in front. */
function requestOrigin(req: RequestLike | undefined): string {
  if (!req) return "";
  const host = req.headers?.get("x-forwarded-host") || req.headers?.get("host");
  if (host) {
    const proto = (req.headers?.get("x-forwarded-proto") || "https").split(",")[0].trim();
    const origin = originOf(`${proto}://${host.split(",")[0].trim()}`);
    if (origin) return origin;
  }
  return req.url ? originOf(req.url) : "";
}

/**
 * Base URL the preview iframe loads. The admin's CSP is `frame-src 'self'`, so outside
 * production it must be the origin serving the admin, never the production site URL.
 */
export function previewBaseUrl(env: Env = process.env, req?: RequestLike): string {
  if (env.VERCEL_ENV === "production") return trimmed(env.NEXT_PUBLIC_SITE_URL);
  const fromRequest = requestOrigin(req);
  if (fromRequest) return fromRequest;
  const vercelHost = (env.VERCEL_BRANCH_URL || env.VERCEL_URL || "").trim().replace(/^https?:\/\//, "").replace(/\/+$/, "");
  if (vercelHost) return `https://${vercelHost}`;
  return trimmed(env.NEXT_PUBLIC_SITE_URL) || "http://localhost:3000";
}

/** Preview URL for a page slug. Read at call time. */
export function pagePreviewUrl(slug: string | null | undefined, env: Env = process.env, req?: RequestLike): string {
  return `${previewBaseUrl(env, req)}/preview/pages/${encodeURIComponent(slug || "home")}`;
}

/**
 * Origin the live-preview postMessage targets. The preview iframe's parent is the admin, which is
 * same-origin outside production, so use the browser origin there. Production uses the site URL.
 */
export function livePreviewServerUrl(env: Env, clientOrigin: string): string {
  if (env.VERCEL_ENV === "production") return trimmed(env.NEXT_PUBLIC_SITE_URL) || clientOrigin;
  return clientOrigin;
}
