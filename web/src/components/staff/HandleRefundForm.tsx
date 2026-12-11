"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { staffFieldClass } from "@/components/staff/ui";

/** Records who handled a needs_refund payment. It does not refund anyone. */
export function HandleRefundForm({ paymentId }: { paymentId: string | number }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/staff/payments/${paymentId}/handle`, {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ note }),
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(body.error || "Unable to mark handled.");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to mark handled.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex min-w-64 flex-col gap-2">
      <label className="text-xs text-text-3">
        Note (required)
        <textarea
          className={staffFieldClass}
          rows={2}
          maxLength={1000}
          required
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="e.g. Refunded in Paystack on 12 Dec"
        />
      </label>
      {error ? <p role="alert" className="text-xs text-danger">{error}</p> : null}
      <Button type="submit" disabled={busy || !note.trim()}>
        {busy ? "Saving..." : "Mark handled"}
      </Button>
    </form>
  );
}
