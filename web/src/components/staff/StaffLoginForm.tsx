"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { loginFieldErrors, type FieldErrors } from "@/lib/auth/form-validation";
import { Button } from "@/components/ui/Button";

const field =
  "field mt-2 w-full rounded-[var(--radius-lg)] border border-edge-subtle bg-inset px-4 py-3 text-text-1 placeholder:text-text-3";

export function StaffLoginForm({ bootstrap }: { bootstrap: boolean }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/staff";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const empty = loginFieldErrors({ email, password, name, requireName: bootstrap });
    setFieldErrors(empty);
    if (Object.keys(empty).length) {
      setError("");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch(bootstrap ? "/api/staff-auth/bootstrap" : "/api/staff-auth/login", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(bootstrap ? { name, email, password } : { email, password }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to sign in.");
      router.push(callbackUrl);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to sign in.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {bootstrap ? (
        <label className="block text-sm text-text-2">
          Full name
          <input className={field} value={name} onChange={(event) => setName(event.target.value)} aria-invalid={Boolean(fieldErrors.name) || undefined} />
            {fieldErrors.name ? <span className="mt-1 block text-sm text-danger" role="alert">{fieldErrors.name}</span> : null}
        </label>
      ) : null}
      <label className="block text-sm text-text-2">
        Work email
        <input
          className={field}
          name="email"
          type="email"
          autoComplete="username"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
          aria-invalid={Boolean(fieldErrors.email) || undefined}
        />
        {fieldErrors.email ? <span className="mt-1 block text-sm text-danger" role="alert">{fieldErrors.email}</span> : null}
      </label>
      <label className="block text-sm text-text-2">
        Password
        <input
          className={field}
          name="password"
          type="password"
          autoComplete={bootstrap ? "new-password" : "current-password"}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
          minLength={bootstrap ? 10 : 1}
          aria-invalid={Boolean(fieldErrors.password) || undefined}
        />
        {fieldErrors.password ? <span className="mt-1 block text-sm text-danger" role="alert">{fieldErrors.password}</span> : null}
      </label>
      {!bootstrap ? (
        <div className="flex justify-end">
          <Link
            href="/staff/forgot-password"
            className="inline-flex min-h-11 items-center px-1 text-xs text-accent transition hover:text-text-1"
          >
            Forgot password?
          </Link>
        </div>
      ) : null}
      {error ? (
        <p className="rounded-xl border border-red-400/30 bg-danger-bg px-3 py-2 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
      <Button type="submit" disabled={busy} className="w-full min-h-11">
        {busy ? "Please wait…" : bootstrap ? "Create first staff account" : "Sign in"}
      </Button>
    </form>
  );
}
