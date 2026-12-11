/**
 * Public Turnstile helpers. The widget is shown only when
 * NEXT_PUBLIC_TURNSTILE_SITE_KEY is set; the token is attached in submitEnquiry.
 */
import {
  enquiryStatusCopy,
  submitEnquiry,
  validateEnquiry,
  type EnquiryPayload,
  type EnquiryResult,
} from "@/lib/enquiries";

export const TURNSTILE_SCRIPT_SRC =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

export type TurnstileSize = "normal" | "compact" | "flexible";

export type TurnstileApi = {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      size?: TurnstileSize;
      theme?: "light" | "dark" | "auto";
      appearance?: "always" | "execute" | "interaction-only";
      "refresh-expired"?: "auto" | "manual" | "never";
      callback?: (token: string) => void;
      "expired-callback"?: () => void;
      "error-callback"?: () => void;
      "timeout-callback"?: () => void;
    },
  ) => string;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
};

type TurnstileWindow = Window & { turnstile?: TurnstileApi };

export function getTurnstileSiteKey(
  value: string | undefined = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
): string | undefined {
  const key = value?.trim();
  return key ? key : undefined;
}


/** Shared 503 copy for enquiry forms and /apply. */
export const TURNSTILE_UNAVAILABLE_COPY = enquiryStatusCopy.turnstileUnavailable;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function isTurnstileUnavailable(body: unknown): boolean {
  if (!isRecord(body)) return false;
  return body.error === "turnstile_unavailable" || body.code === "turnstile_unavailable";
}

/**
 * /apply returns `{ error, code }`. Show `error` directly, except for
 * turnstile_unavailable, which uses the shared retry copy.
 */
export function publicFormErrorMessage(
  body: unknown,
  fallback = "Something went wrong",
): string {
  if (isTurnstileUnavailable(body)) return TURNSTILE_UNAVAILABLE_COPY;
  if (isRecord(body) && typeof body.error === "string" && body.error.length > 0) {
    return body.error;
  }
  return fallback;
}

let loadPromise: Promise<TurnstileApi> | null = null;

export function loadTurnstileScript(
  doc: Document | undefined = typeof document === "undefined" ? undefined : document,
  win: TurnstileWindow | undefined = typeof window === "undefined" ? undefined : window,
): Promise<TurnstileApi> {
  if (!doc || !win) {
    return Promise.reject(new Error("Turnstile can only load in the browser."));
  }
  if (win.turnstile) return Promise.resolve(win.turnstile);
  if (loadPromise) return loadPromise;

  loadPromise = new Promise((resolve, reject) => {
    const existing = doc.querySelector<HTMLScriptElement>("script[data-tsa-turnstile]");
    const onReady = () => {
      if (win.turnstile) {
        resolve(win.turnstile);
        return;
      }
      loadPromise = null;
      reject(new Error("Turnstile failed to load."));
    };
    const onError = () => {
      loadPromise = null;
      reject(new Error("Turnstile failed to load."));
    };

    if (existing) {
      existing.addEventListener("load", onReady, { once: true });
      existing.addEventListener("error", onError, { once: true });
      if (win.turnstile) onReady();
      return;
    }

    const script = doc.createElement("script");
    script.src = TURNSTILE_SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.dataset.tsaTurnstile = "true";
    script.addEventListener("load", onReady, { once: true });
    script.addEventListener("error", onError, { once: true });
    doc.head.appendChild(script);
  });

  return loadPromise;
}

/** Reset the widget after a request is actually sent, including turnstile_failed. */
export async function submitEnquiryWithTurnstile(
  payload: EnquiryPayload,
  options: {
    token?: string;
    reset?: () => void;
    fetcher?: typeof fetch;
  } = {},
): Promise<EnquiryResult> {
  const clientErrors = validateEnquiry(payload);
  if (Object.keys(clientErrors).length > 0) {
    return { ok: false, error: "validation_error", fieldErrors: clientErrors };
  }

  const result = await submitEnquiry(
    { ...payload, turnstileToken: options.token },
    options.fetcher,
  );
  options.reset?.();
  return result;
}
