import type { NextConfig } from "next";
import path from "path";
import { fileURLToPath } from "url";
import { withPayload } from "@payloadcms/next/withPayload";
import { publicRedirects, retiredAppRedirects } from "./src/lib/public-redirects";

const filename = fileURLToPath(import.meta.url);
const dirname = path.dirname(filename);

const nextConfig: NextConfig = {
  experimental: {
    // This app has several root layouts (marketing, portal, staff, Payload), so
    // there is no single layout Next can compose a 404 from for a URL that
    // matches no route. `global-not-found` is the documented convention for
    // exactly that case; it returns its own complete document.
    globalNotFound: true,
  },
  images: {
    formats: ["image/avif", "image/webp"],
    // Next 16: if localPatterns is set, ONLY these paths work.
    // Must include site assets (/images, /brand), not just Payload media.
    localPatterns: [
      { pathname: "/images/**" },
      { pathname: "/brand/**" },
      { pathname: "/api/media/file/**" },
    ],
  },
  // Payload import-map resolution on production webpack builds
  webpack: (webpackConfig) => {
    webpackConfig.resolve.extensionAlias = {
      ".cjs": [".cts", ".cjs"],
      ".js": [".ts", ".tsx", ".js", ".jsx"],
      ".mjs": [".mts", ".mjs"],
    };
    return webpackConfig;
  },
  turbopack: {
    root: path.resolve(dirname),
  },
  /**
   * Website Structure doc IA + retired routes. permanent: true issues 308.
   * Destinations point at final URLs (no redirect chains).
   */
  async redirects() {
    return [
      ...publicRedirects,
      ...retiredAppRedirects,
      { source: "/staff/website/events", destination: "/staff/events", permanent: true },
      { source: "/staff/website/events/new", destination: "/staff/events/new", permanent: true },
      { source: "/staff/website/events/:id", destination: "/staff/events/:id", permanent: true },
    ];
  },

  async headers() {
    // Vercel injects its live-feedback widget into preview deployments only.
    // Without this the widget is blocked and every preview logs a CSP error
    // that looks like an app fault; production stays locked down.
    const preview = process.env.VERCEL_ENV === "preview";
    const previewScripts = preview ? " https://vercel.live" : "";
    const previewFrames = preview ? " https://vercel.live" : "";
    const previewConnect = preview ? " https://vercel.live wss://vercel.live" : "";
    const buildCsp = (frameAncestors: string, selfFrames = "") => [
      "default-src 'self'",
      "base-uri 'self'",
      "form-action 'self'",
      `frame-ancestors ${frameAncestors}`,
      `script-src 'self' 'unsafe-inline' 'unsafe-eval' https://analytics.ahrefs.com https://static.cloudflareinsights.com https://challenges.cloudflare.com${previewScripts}`,
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: blob: https:",
      // static.cloudflareinsights.com is Cloudflare's own edge-injected analytics
      // beacon (present whenever the zone is proxied through Cloudflare) — not
      // something this app loads itself, so it needs an explicit CSP allowance.
      `connect-src 'self' https://analytics.ahrefs.com https://api.paystack.co https://checkout.paystack.com https://cloudflareinsights.com https://challenges.cloudflare.com${previewConnect}`,
      `frame-src${selfFrames} https://www.youtube.com https://youtube.com https://www.youtube-nocookie.com https://checkout.paystack.com https://challenges.cloudflare.com${previewFrames}`,
    ].join("; ");
    const securityHeaders = (frameOptions: string, frameAncestors: string, selfFrames = "") => [
      { key: "X-Frame-Options", value: frameOptions },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
      { key: "Content-Security-Policy", value: buildCsp(frameAncestors, selfFrames) },
    ];
    return [
      // Staff preview routes only: same-origin framing so Payload Live Preview can embed them.
      { source: "/preview/:path*", headers: securityHeaders("SAMEORIGIN", "'self'") },
      // The Payload admin may embed those preview routes (frame-src 'self'); it is itself still unframeable.
      { source: "/admin/:path*", headers: securityHeaders("DENY", "'none'", " 'self'") },
      // Everything else stays unframeable. The negative lookahead keeps the rules disjoint.
      { source: "/:path((?!preview(?:/|$)|admin(?:/|$)).*)", headers: securityHeaders("DENY", "'none'") },
    ];
  },
};

export default withPayload(nextConfig, { devBundleServerPackages: false });
