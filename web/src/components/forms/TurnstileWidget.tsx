"use client";

import {
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from "react";
import {
  getTurnstileSiteKey,
  loadTurnstileScript,
  submitEnquiryWithTurnstile,
  type TurnstileSize,
} from "@/lib/turnstile-client";
import type { EnquiryPayload, EnquiryResult } from "@/lib/enquiries";
import { cn } from "@/lib/utils";

export type TurnstileWidgetHandle = {
  reset: () => void;
};

export function TurnstileWidget({
  ref,
  siteKey,
  size = "flexible",
  className,
  onToken,
  onExpire,
  onError,
}: {
  ref?: Ref<TurnstileWidgetHandle>;
  siteKey?: string;
  size?: TurnstileSize;
  className?: string;
  onToken?: (token: string) => void;
  onExpire?: () => void;
  onError?: () => void;
}) {
  const key = (siteKey ?? getTurnstileSiteKey() ?? "").trim() || undefined;
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const apiRef = useRef<Awaited<ReturnType<typeof loadTurnstileScript>> | null>(null);
  const onTokenRef = useRef(onToken);
  const onExpireRef = useRef(onExpire);
  const onErrorRef = useRef(onError);
  const labelId = useId();

  useEffect(() => {
    onTokenRef.current = onToken;
    onExpireRef.current = onExpire;
    onErrorRef.current = onError;
  });

  const reset = useCallback(() => {
    const id = widgetIdRef.current;
    if (id && apiRef.current) apiRef.current.reset(id);
  }, []);

  useImperativeHandle(ref, () => ({ reset }), [reset]);

  useEffect(() => {
    if (!key || !containerRef.current) return;
    const container = containerRef.current;
    let cancelled = false;

    loadTurnstileScript()
      .then((api) => {
        if (cancelled || !container) return;
        apiRef.current = api;
        widgetIdRef.current = api.render(container, {
          sitekey: key,
          size,
          theme: "auto",
          appearance: "always",
          "refresh-expired": "auto",
          callback: (token) => onTokenRef.current?.(token),
          "expired-callback": () => onExpireRef.current?.(),
          "error-callback": () => onErrorRef.current?.(),
          "timeout-callback": () => onErrorRef.current?.(),
        });
      })
      .catch(() => {
        if (!cancelled) onErrorRef.current?.();
      });

    return () => {
      cancelled = true;
      const id = widgetIdRef.current;
      widgetIdRef.current = null;
      if (id && apiRef.current) apiRef.current.remove(id);
    };
  }, [key, size]);

  if (!key) return null;

  return (
    <div className={cn("w-full max-w-full", className)}>
      <p id={labelId} className="sr-only">
        Confirm you are human
      </p>
      <div
        ref={containerRef}
        data-testid="turnstile-widget"
        className="max-w-full overflow-x-auto"
        aria-labelledby={labelId}
      />
    </div>
  );
}

export function useTurnstile(options?: { size?: TurnstileSize; className?: string }): {
  enabled: boolean;
  ready: boolean;
  token: string | null;
  widget: ReactNode;
  submit: (payload: EnquiryPayload, fetcher?: typeof fetch) => Promise<EnquiryResult>;
  reset: () => void;
} {
  const siteKey = getTurnstileSiteKey();
  const widgetRef = useRef<TurnstileWidgetHandle>(null);
  const [token, setToken] = useState<string | null>(null);

  const reset = useCallback(() => {
    widgetRef.current?.reset();
    setToken(null);
  }, []);

  const submit = useCallback(
    (payload: EnquiryPayload, fetcher?: typeof fetch) =>
      submitEnquiryWithTurnstile(payload, {
        token: token ?? undefined,
        reset,
        fetcher,
      }),
    [token, reset],
  );

  const widget = siteKey ? (
    <TurnstileWidget
      ref={widgetRef}
      siteKey={siteKey}
      size={options?.size ?? "flexible"}
      className={options?.className}
      onToken={setToken}
      onExpire={() => setToken(null)}
      onError={() => setToken(null)}
    />
  ) : null;

  return {
    enabled: Boolean(siteKey),
    ready: !siteKey || Boolean(token),
    token,
    widget,
    submit,
    reset,
  };
}
