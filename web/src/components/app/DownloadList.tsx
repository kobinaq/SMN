import { Download, ExternalLink } from "@/components/ui/icons";
import type { LearnerDownload } from "@/lib/learner-files";
import { cn } from "@/lib/utils";

/** Files and links a learner can take away, each with its type and size. */
export function DownloadList({ items, className }: { items: LearnerDownload[]; className?: string }) {
  if (!items.length) return null;
  return (
    <ul className={cn("grid gap-2 sm:grid-cols-2", className)}>
      {items.map((item) => (
        <li key={`${item.url}-${item.label}`}>
          <a
            href={item.url}
            target="_blank"
            rel="noreferrer"
            className="flex min-h-11 items-center justify-between gap-3 rounded-[var(--radius-md)] border border-edge-subtle bg-inset px-4 py-3 text-sm text-text-2 transition-colors hover:border-accent/35 hover:text-text-1"
          >
            <span className="min-w-0">
              <span className="block truncate text-text-1">{item.label}</span>
              <span className="mt-0.5 block text-xs text-text-3">{item.meta}</span>
            </span>
            {item.external ? (
              <ExternalLink className="h-4 w-4 shrink-0 text-accent" aria-hidden />
            ) : (
              <Download className="h-4 w-4 shrink-0 text-accent" aria-hidden />
            )}
            <span className="sr-only">{item.external ? "(opens in a new tab)" : "(download)"}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
