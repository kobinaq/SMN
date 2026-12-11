"use client";
/* eslint-disable @next/next/no-img-element */

import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { UserRound } from "@/components/ui/icons";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { profilePhotoProblem } from "@/lib/member-profile";

/** Upload, replace or remove the learner's photo. JPG, PNG or WebP under 4 MB. */
export function ProfilePhoto({ photoUrl, name }: { photoUrl: string; name: string }) {
  const router = useRouter();
  const toast = useToast();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function send(method: "POST" | "DELETE", body?: FormData) {
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch("/api/member-auth/profile/photo", { method, credentials: "include", body });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Could not save your photo.");
      const done = method === "POST" ? "Photo saved." : "Photo removed.";
      setMessage(done);
      toast.push(done, "success");
      router.refresh();
    } catch (err) {
      const next = err instanceof Error ? err.message : "Could not save your photo.";
      setMessage(next);
      toast.push(next, "error");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function onPick(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const problem = profilePhotoProblem(file);
    if (problem) {
      setMessage(problem);
      event.target.value = "";
      return;
    }
    const body = new FormData();
    body.set("photo", file);
    void send("POST", body);
  }

  return (
    <div className="flex flex-wrap items-center gap-5">
      <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-edge-subtle bg-inset">
        {photoUrl ? (
          <img src={photoUrl} alt={`Photo of ${name || "you"}`} className="h-full w-full object-cover" />
        ) : (
          <UserRound className="h-8 w-8 text-text-3" aria-hidden />
        )}
      </div>
      <div className="space-y-2">
        <div className="btn-row-mobile flex flex-wrap gap-2">
          <label
            htmlFor={inputId}
            className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full border border-edge bg-inset px-5 text-sm font-semibold text-text-1 transition-colors hover:border-edge-strong focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent"
            aria-disabled={busy}
          >
            {busy ? "Saving…" : photoUrl ? "Change photo" : "Add a photo"}
            <input
              ref={inputRef}
              id={inputId}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              disabled={busy}
              onChange={onPick}
            />
          </label>
          {photoUrl ? (
            <Button type="button" variant="ghost" disabled={busy} onClick={() => void send("DELETE")}>
              Remove photo
            </Button>
          ) : null}
        </div>
        <p className="text-xs text-text-3">JPG, PNG or WebP, under 4 MB.</p>
        {message ? (
          <p className="text-sm text-text-2" role="status" aria-live="polite">
            {message}
          </p>
        ) : null}
      </div>
    </div>
  );
}
