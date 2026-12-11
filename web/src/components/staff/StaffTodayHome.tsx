"use client";

import Link from "next/link";
import { useState } from "react";
import {
  StaffActionCard,
  StaffEmptyState,
  StaffMetricGrid,
  StaffPageHeader,
  StaffPanel,
  StaffSection,
} from "@/components/staff/ui";
import { Button } from "@/components/ui/Button";

type AttentionItem = {
  key: string;
  label: string;
  detail: string;
  value: number;
  href: string;
  tone: string;
};

type Metric = { label: string; value: string | number; href: string };
type Health = { label: string; detail: string; tone: string };
type Activity = { label: string; detail: string; href: string; at: string };
type QuickAction = { href: string; label: string };

function readableDate(value: string) {
  return new Intl.DateTimeFormat("en-GH", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

const toneBorder: Record<string, string> = {
  mint: "border-ai/40",
  amber: "border-amber-300/40",
  violet: "border-purple-300/40",
  red: "border-danger/40",
  blue: "border-accent/40",
};

export function StaffTodayHome({
  name,
  roleLabel,
  denied,
  attention,
  metrics,
  health,
  activities,
  quickActions,
}: {
  name: string;
  roleLabel: string;
  denied?: boolean;
  attention: AttentionItem[];
  metrics: Metric[];
  health: Health[];
  activities: Activity[];
  quickActions: QuickAction[];
}) {
  const primary = attention.slice(0, 3);
  const hasWork = primary.length > 0;
  const [moreOpen, setMoreOpen] = useState(!hasWork);

  return (
    <div className="space-y-6">
      <StaffPageHeader
        eyebrow={roleLabel}
        title={`Today, ${name}`}
        hint={hasWork ? "Start with what needs a decision." : "Nothing waiting. You're clear."}
        action={{ href: "/", label: "View live site" }}
      />

      {denied ? (
        <p className="rounded-2xl border border-warn/30 bg-warn-bg px-4 py-3 text-sm text-warn" role="status">
          Your role can’t open that area. Here’s what you can manage.
        </p>
      ) : null}

      <StaffPanel>
        <StaffSection title="Do next" aside={hasWork ? `${attention.length} waiting` : "All clear"} />
        {hasWork ? (
          <div className="grid gap-3 md:grid-cols-1 lg:grid-cols-3">
            {primary.map((item) => (
              <StaffActionCard
                key={item.key}
                href={item.href}
                value={item.value}
                label={item.label}
                detail={item.detail}
                tone={item.tone as "mint" | "amber" | "violet" | "red" | "blue"}
              />
            ))}
          </div>
        ) : (
          <StaffEmptyState
            title="You're clear"
            description="No queues need a decision right now."
            action={quickActions[0] ? { href: quickActions[0].href, label: quickActions[0].label } : undefined}
          />
        )}
        {!hasWork && quickActions.length > 1 ? (
          <div className="mt-4 flex flex-wrap gap-2">
            {quickActions.slice(0, 3).map((action) => (
              <Button key={`${action.href}-${action.label}`} href={action.href} variant="secondary">
                {action.label}
              </Button>
            ))}
          </div>
        ) : null}
      </StaffPanel>

      <div>
        <button
          type="button"
          className="mb-3 inline-flex min-h-11 items-center text-xs font-medium tracking-wide text-text-3 transition hover:text-text-2"
          onClick={() => setMoreOpen((value) => !value)}
          aria-expanded={moreOpen}
        >
          {moreOpen ? "Hide more today" : "Show more today"}
        </button>
        {moreOpen ? (
          <div className="space-y-6 animate-[staff-fade-in_220ms_cubic-bezier(0.32,0.72,0,1)_both]">
            <div className="grid gap-3 md:grid-cols-3" aria-label="Platform health">
              {health.map((item) => (
                <StaffPanel key={item.label} className={toneBorder[item.tone] || ""}>
                  <b className="text-sm text-text-1">{item.label}</b>
                  <p className="mt-2 text-xs text-text-2">{item.detail}</p>
                </StaffPanel>
              ))}
            </div>

            <StaffPanel>
              <StaffSection title="Network health" />
              <StaffMetricGrid
                items={metrics.slice(0, 8).map((metric) => ({
                  label: metric.label,
                  value: metric.value,
                }))}
              />
              <div className="mt-3 flex flex-wrap gap-2">
                {metrics.slice(0, 4).map((metric) => (
                  <Link
                    key={metric.label}
                    href={metric.href}
                    className="rounded-full border border-edge-subtle px-3 py-1 text-[11px] text-text-3 transition hover:border-accent/35 hover:text-text-1"
                  >
                    {metric.label}
                  </Link>
                ))}
              </div>
            </StaffPanel>

            <StaffPanel>
              <StaffSection title="Recent activity" />
              {activities.length ? (
                <div className="space-y-1">
                  {activities.map((item) => (
                    <Link
                      key={`${item.label}-${item.href}-${item.at}`}
                      href={item.href}
                      className="flex items-center justify-between gap-4 rounded-xl px-3 py-3 transition hover:bg-inset"
                    >
                      <span>
                        <b className="block text-sm text-text-1">{item.label}</b>
                        <small className="text-xs text-text-3">{item.detail}</small>
                      </span>
                      <time className="text-xs text-text-3" dateTime={item.at}>
                        {readableDate(item.at)}
                      </time>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-text-3">No audited staff actions yet.</p>
              )}
            </StaffPanel>
          </div>
        ) : null}
      </div>
    </div>
  );
}
