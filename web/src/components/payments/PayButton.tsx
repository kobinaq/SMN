"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { trackEvent } from "@/lib/analytics";
import { shouldShowPayButton, startPayment, type PayTarget } from "@/lib/payments/pay-client";
import { formatPesewas } from "@/lib/programs/display";

/**
 * Paystack checkout for a priced item. Renders nothing without a price above
 * zero. The amount shown here is display only: the server charges the price
 * stored in Payload.
 */
export function PayButton({
  itemType,
  itemId,
  amount,
  currency,
  label = "Pay now",
  className = "mt-6",
}: PayTarget & { label?: string; className?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // State updates are async, so a fast second click can slip in before `busy`
  // renders. The ref flips at once and closes that gap.
  const inFlight = useRef(false);

  if (!shouldShowPayButton(amount)) return null;

  async function pay() {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    trackEvent("payment_start", { kind: itemType });
    const outcome = await startPayment({ itemType, itemId }, window.location.pathname);
    if (outcome.action === "error") {
      setError(outcome.message);
      inFlight.current = false;
      setBusy(false);
      return;
    }
    window.location.assign(outcome.url);
  }

  return (
    <div className={className}>
      <Button type="button" onClick={pay} disabled={busy} aria-busy={busy}>
        {busy ? "Please wait…" : `${label} · ${formatPesewas(amount, currency)}`}
      </Button>
      {error ? (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
