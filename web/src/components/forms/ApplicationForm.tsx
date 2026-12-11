"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { applicationFieldErrors, type ApplicationFieldErrors } from "@/lib/forms/application-validation";
import { useTurnstile } from "@/components/forms/TurnstileWidget";
import { Select } from "@/components/ui/Select";
import { publicFormErrorMessage } from "@/lib/turnstile-client";
import { cn } from "@/lib/utils";
import { trackEvent } from "@/lib/analytics";
import { cta } from "@/lib/cta";

const levels = ["Beginner", "Intermediate", "Advanced"] as const;

export function ApplicationForm({
  cohorts = [],
}: {
  cohorts?: Array<{ id: string | number; name: string }>;
}) {
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<ApplicationFieldErrors>({});
  const [submittedKey, setSubmittedKey] = useState("");
  const turnstile = useTurnstile();

  useEffect(() => {
    trackEvent("application_start", { location: "apply_page" });
  }, []);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus("loading");
    setMessage("");
    setErrors({});

    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form).entries());
    // noValidate skips native required bubbles, so every required field is checked here.
    const values: Record<string, string> = {};
    for (const [key, value] of Object.entries(data)) values[key] = String(value);
    const fieldErrors = applicationFieldErrors(values, { requireCourse: cohorts.length > 1 });
    if (Object.keys(fieldErrors).length) {
      setErrors(fieldErrors);
      setStatus("idle");
      return;
    }
    if (!turnstile.ready) {
      setStatus("idle");
      return;
    }
    const dedupeKey = `${String(data.email || "").toLowerCase()}::${String(data.name || "")}`;
    if (submittedKey && submittedKey === dedupeKey) {
      setStatus("error");
      setMessage("This application was already submitted in this session. Check your email or contact TSA if you need to update it.");
      return;
    }

    const body: Record<string, string> = {};
    for (const [key, value] of Object.entries(data)) body[key] = String(value);
    if (turnstile.token) body.turnstileToken = turnstile.token;

    try {
      const res = await fetch("/api/forms/cohort-apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      let json: { ok?: boolean; error?: string; code?: string } = {};
      try {
        json = (await res.json()) as { ok?: boolean; error?: string; code?: string };
      } catch {
        json = {};
      }
      turnstile.reset();
      if (!res.ok) throw new Error(publicFormErrorMessage(json, "Something went wrong"));
      setStatus("success");
      setSubmittedKey(dedupeKey);
      setMessage("");
      trackEvent("application_complete", { location: "apply_page" });
      form.reset();
    } catch (err) {
      turnstile.reset();
      setStatus("error");
      setMessage(err instanceof Error ? err.message : "Unable to submit. Try again.");
      trackEvent("application_error", { location: "apply_page" });
    }
  }

  const fieldError = (key: string) =>
    errors[key] ? (
      <p id={`apply-${key}-error`} className="mt-1.5 text-sm text-danger" role="alert">
        {errors[key]}
      </p>
    ) : null;

  const field =
    "field w-full border border-edge-subtle bg-inset px-4 py-3.5 text-text-1 placeholder:text-text-3 sm:py-3";

  if (status === "success") {
    return (
      <div className=" border border-mint/25 bg-ai/5 p-6 text-sm leading-relaxed text-text-2">
        <p className="font-display text-2xl text-text-1">Application received</p>
        <p className="mt-4">
          Thank you. Your cohort application has been submitted. We will email you within{" "}
          <strong className="text-text-1">3 to 5 business days</strong> with a decision or follow-up
          questions.
        </p>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-text-2">
          <li>No payment is due until after acceptance.</li>
          <li>Check your inbox (and spam folder) for confirmation from TSA.</li>
          <li>If you do not hear back after five business days, contact us.</li>
        </ul>
        <div className="btn-row-mobile mt-6">
          <Button href="/programs/cohorts/social-media-marketing" variant="secondary">
            Review program details
          </Button>
          <Button href="/partnerships" variant="ghost">
            Contact support
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3 sm:space-y-4" noValidate>
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        className="hidden"
        aria-hidden
      />
      {cohorts.length > 1 ? (
        <div>
          <label className="mb-1.5 block text-xs text-text-3" htmlFor="apply-course">
            Which program?
          </label>
          <Select id="apply-course" className={cn(field, "bg-raised")} name="course" required defaultValue="" aria-invalid={errors.course ? true : undefined} aria-describedby={errors.course ? "apply-course-error" : undefined}>
            <option value="" disabled>
              Select a program
            </option>
            {cohorts.map((cohort) => (
              <option key={String(cohort.id)} value={String(cohort.id)}>
                {cohort.name}
              </option>
            ))}
          </Select>
          {fieldError("course")}
        </div>
      ) : cohorts.length === 1 ? (
        <input type="hidden" name="course" value={String(cohorts[0].id)} />
      ) : null}
      <div className="grid gap-3 sm:gap-4 md:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs text-text-3" htmlFor="apply-name">
            Full name
          </label>
          <input
            id="apply-name"
            className={field}
            name="name"
            required
            minLength={2}
            placeholder="Full name"
            autoComplete="name"
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={errors.name ? "apply-name-error" : undefined}
          />
          {fieldError("name")}
        </div>
        <div>
          <label className="mb-1.5 block text-xs text-text-3" htmlFor="apply-email">
            Email
          </label>
          <input
            id="apply-email"
            className={field}
            name="email"
            type="email"
            required
            placeholder="Email"
            autoComplete="email"
            inputMode="email"
            aria-invalid={errors.email ? true : undefined}
            aria-describedby={errors.email ? "apply-email-error" : undefined}
          />
          {fieldError("email")}
        </div>
        <div>
          <label className="mb-1.5 block text-xs text-text-3" htmlFor="apply-phone">
            WhatsApp / phone
          </label>
          <input
            id="apply-phone"
            className={field}
            name="phone"
            required
            placeholder="WhatsApp / phone"
            autoComplete="tel"
            inputMode="tel"
            aria-invalid={errors.phone ? true : undefined}
            aria-describedby={errors.phone ? "apply-phone-error" : undefined}
          />
          {fieldError("phone")}
        </div>
        <div>
          <label className="mb-1.5 block text-xs text-text-3" htmlFor="apply-country">
            City / country
          </label>
          <input
            id="apply-country"
            className={field}
            name="country"
            required
            placeholder="City / Country"
            autoComplete="address-level2"
            aria-invalid={errors.country ? true : undefined}
            aria-describedby={errors.country ? "apply-country-error" : undefined}
          />
          {fieldError("country")}
        </div>
        <div>
          <label className="mb-1.5 block text-xs text-text-3" htmlFor="apply-role">
            Current role
          </label>
          <input id="apply-role" className={field} name="role" required placeholder="Current role" aria-invalid={errors.role ? true : undefined}
            aria-describedby={errors.role ? "apply-role-error" : undefined}
          />
          {fieldError("role")}
        </div>
        <div>
          <label id="apply-level-label" className="mb-1.5 block text-xs text-text-3" htmlFor="apply-level">
            Experience level
          </label>
          <Select
            id="apply-level"
            className={cn(field, "bg-raised")}
            name="level"
            required
            defaultValue=""
            aria-labelledby="apply-level-label"
            aria-invalid={errors.level ? true : undefined}
            aria-describedby={errors.level ? "apply-level-error" : undefined}
            onChange={() => setErrors((prev) => ({ ...prev, level: undefined }))}
          >
            <option value="" disabled>
              Experience level
            </option>
            {levels.map((level) => (
              <option key={level} value={level}>
                {level}
              </option>
            ))}
          </Select>
          {errors.level ? (
            <p id="apply-level-error" className="mt-1.5 text-sm text-danger" role="alert">
              {errors.level}
            </p>
          ) : null}
        </div>
        <div>
          <label className="mb-1.5 block text-xs text-text-3" htmlFor="apply-linkedin">
            LinkedIn URL (optional)
          </label>
          <input
            id="apply-linkedin"
            className={field}
            name="linkedin"
            placeholder="LinkedIn URL"
            inputMode="url"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs text-text-3" htmlFor="apply-portfolio">
            Portfolio URL (optional)
          </label>
          <input
            id="apply-portfolio"
            className={field}
            name="portfolio"
            placeholder="Portfolio URL"
            inputMode="url"
          />
        </div>
      </div>
      <div>
        <label className="mb-1.5 block text-xs text-text-3" htmlFor="apply-goals">
          What do you want from this cohort?
        </label>
        <textarea
          id="apply-goals"
          className={cn(field, "min-h-28 resize-y")}
          name="goals"
          required
          minLength={20}
          placeholder="What do you want from this cohort?"
        aria-invalid={errors.goals ? true : undefined}
          aria-describedby={errors.goals ? "apply-goals-error" : undefined}
        />
        {fieldError("goals")}
      </div>
      <div>
        <label className="mb-1.5 block text-xs text-text-3" htmlFor="apply-source">
          How did you hear about Think Social Academy? (optional)
        </label>
        <input
          id="apply-source"
          className={field}
          name="source"
          placeholder="How did you hear about Think Social Academy?"
        />
      </div>
      {turnstile.widget}
      <Button type="submit" disabled={status === "loading" || !turnstile.ready} className="w-full md:w-auto">
        {status === "loading" ? "Submitting…" : cta.submitApplication.label}
      </Button>
      {message ? (
        <p className={cn("text-sm", status === "error" ? "text-danger" : "text-ai")} role="alert">
          {message}
        </p>
      ) : null}
    </form>
  );
}
