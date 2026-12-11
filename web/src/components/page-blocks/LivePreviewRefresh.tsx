"use client";

import { RefreshRouteOnSave } from "@payloadcms/live-preview-react";
import { useRouter } from "next/navigation";
import { livePreviewServerUrl } from "@/lib/page-blocks/preview-url";

/**
 * Refreshes the server-rendered preview when the editor saves or autosaves a draft.
 * `production` comes from the server because VERCEL_ENV is not exposed to the browser.
 */
export function LivePreviewRefresh({ production = false }: { production?: boolean }) {
  const router = useRouter();
  const serverURL = livePreviewServerUrl(
    { VERCEL_ENV: production ? "production" : undefined, NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL },
    typeof window === "undefined" ? "" : window.location.origin,
  );
  return <RefreshRouteOnSave refresh={() => router.refresh()} serverURL={serverURL} />;
}
