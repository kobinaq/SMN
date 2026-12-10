"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useId, useState } from "react";
import { Button } from "@/components/ui/Button";
import { loginFieldErrors, type FieldErrors } from "@/lib/auth/form-validation";

const field =
  "field w-full border border-edge-subtle bg-inset px-4 py-3.5 text-text-1 placeholder:text-text-3 sm:py-3";

function safeCallbackUrl(value: string | null) {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes(String.fromCharCode(92))) {
    return "/app";
  }
  return value;
}

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = safeCallbackUrl(searchParams.get("callbackUrl"));
  const errorId = useId();
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [message, setMessage] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form).entries());
    const empty = loginFieldErrors({ email: String(data.email ?? ""), password: String(data.password ?? "") });
    setFieldErrors(empty);
    if (Object.keys(empty).length) {
      setStatus("idle");
      setMessage("");
      return;
    }
    setStatus("loading");
    setMessage("");

    try {
      const res = await fetch("/api/member-auth/login", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: data.email,
          password: data.password,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        errors?: { message?: string }[];
        message?: string;
      };
      if (!res.ok) {
        throw new Error(
          json.errors?.[0]?.message || json.message || "Invalid email or password.",
        );
      }
      router.push(callbackUrl);
      router.refresh();
    } catch (err) {
      setStatus("error");
      setMessage(err instanceof Error ? err.message : "Unable to sign in.");
    }
  }

  const invalid = status === "error";

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-3 sm:space-y-4">
      <label htmlFor="login-email" className="sr-only">
        Email
      </label>
      <input
        id="login-email"
        className={field}
        name="email"
        type="email"
        required
        autoComplete="email"
        placeholder="Email"
        inputMode="email"
        aria-invalid={invalid || Boolean(fieldErrors.email) || undefined}
        aria-describedby={invalid ? errorId : fieldErrors.email ? "login-email-error" : undefined}
      />
      {fieldErrors.email ? (
        <p id="login-email-error" className="text-sm text-danger" role="alert">{fieldErrors.email}</p>
      ) : null}
      <label htmlFor="login-password" className="sr-only">
        Password
      </label>
      <input
        id="login-password"
        className={field}
        name="password"
        type="password"
        required
        autoComplete="current-password"
        placeholder="Password"
        aria-invalid={invalid || Boolean(fieldErrors.password) || undefined}
        aria-describedby={invalid ? errorId : fieldErrors.password ? "login-password-error" : undefined}
      />
      {fieldErrors.password ? (
        <p id="login-password-error" className="text-sm text-danger" role="alert">{fieldErrors.password}</p>
      ) : null}
      <div className="flex justify-end">
        <Link
          href="/forgot-password"
          className="inline-flex min-h-11 items-center px-1 text-xs text-accent transition hover:text-text-1"
        >
          Forgot password?
        </Link>
      </div>
      <Button type="submit" className="w-full" disabled={status === "loading"}>
        {status === "loading" ? "Signing in…" : "Sign in"}
      </Button>
      {message ? (
        <p id={errorId} className="text-sm text-danger" role="alert" aria-live="assertive">
          {message}
        </p>
      ) : null}
      <p className="pt-2 text-center text-sm text-text-3">
        New here?{" "}
        <Link href="/signup" className="text-accent hover:text-text-1">
          Create a member account
        </Link>
      </p>
    </form>
  );
}
