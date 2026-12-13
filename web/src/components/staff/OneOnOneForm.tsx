"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { staffFieldClass } from "@/components/staff/ui";

export function OneOnOneForm({ initial }: { initial: { priceCedis: string; included: string[] } }) {
  const router = useRouter();
  const [priceCedis, setPrice] = useState(initial.priceCedis);
  const [included, setIncluded] = useState(initial.included.join("\n"));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/staff/one-on-one", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ priceCedis, included: included.split("\n") }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to save.");
      setMessage("Saved. The website shows it within a minute.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to save.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-4 md:grid-cols-2">
      <label className="block text-sm text-text-2">
        Price (GH₵)
        <input
          className={staffFieldClass}
          name="priceCedis"
          value={priceCedis}
          placeholder="e.g. 2500. Blank shows Price to be announced"
          onChange={(event) => setPrice(event.target.value)}
        />
      </label>
      <label className="block text-sm text-text-2 md:col-span-2">
        {"What's included, one per line"}
        <textarea
          className={`${staffFieldClass} min-h-32`}
          name="included"
          value={included}
          onChange={(event) => setIncluded(event.target.value)}
        />
      </label>
      <div className="flex items-center gap-3 md:col-span-2">
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save One-on-One"}
        </Button>
        {message ? (
          <span className="text-sm text-text-2" aria-live="polite">
            {message}
          </span>
        ) : null}
      </div>
    </form>
  );
}
