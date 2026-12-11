"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";

type ProfileValues = {
  name: string;
  location: string;
  linkedin: string;
};

/** Name, location and LinkedIn. Only these three keys are sent, so nothing else on the account changes. */
export function ProfileForm({ initial }: { initial: ProfileValues }) {
  const router = useRouter();
  const toast = useToast();
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus("loading");
    setMessage("");
    const data = new FormData(e.currentTarget);
    const name = String(data.get("name") || "").trim();
    if (name.length < 2) {
      setStatus("error");
      setMessage("Enter your full name, at least 2 letters.");
      return;
    }

    try {
      const res = await fetch("/api/member-auth/profile", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          location: String(data.get("location") || ""),
          linkedin: String(data.get("linkedin") || ""),
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Could not save your profile.");
      setStatus("success");
      setMessage("Profile saved.");
      toast.push("Profile saved.", "success");
      router.refresh();
    } catch (err) {
      setStatus("error");
      const next = err instanceof Error ? err.message : "Could not save your profile.";
      setMessage(next);
      toast.push(next, "error");
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <Field label="Full name" htmlFor="profile-name" required hint="This is the name printed on your certificates.">
        <Input id="profile-name" name="name" required minLength={2} maxLength={120} defaultValue={initial.name} autoComplete="name" />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Location" htmlFor="profile-location">
          <Input
            id="profile-location"
            name="location"
            maxLength={120}
            defaultValue={initial.location}
            placeholder="Accra, Ghana"
            autoComplete="address-level2"
          />
        </Field>
        <Field label="LinkedIn" htmlFor="profile-linkedin">
          <Input
            id="profile-linkedin"
            name="linkedin"
            type="url"
            defaultValue={initial.linkedin}
            placeholder="https://linkedin.com/in/…"
          />
        </Field>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={status === "loading"} aria-busy={status === "loading"}>
          {status === "loading" ? "Saving…" : "Save profile"}
        </Button>
        {message ? (
          <p className={`text-sm ${status === "error" ? "text-danger" : "text-ai"}`} role="status" aria-live="polite">
            {message}
          </p>
        ) : null}
      </div>
    </form>
  );
}
