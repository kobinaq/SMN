import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { staffFieldClass } from "@/components/staff/ui";

export type FilterField =
  | { name: string; label: string; type: "text"; value?: string; placeholder?: string }
  | { name: string; label: string; type: "select"; value?: string; options: Array<{ value: string; label: string }> };

/** GET form: filters live in the query string, so a filtered view is a shareable link. */
export function StaffFilterBar({ fields, resetHref }: { fields: FilterField[]; resetHref: string }) {
  return (
    <form method="get" className="mb-4 flex flex-wrap items-end gap-3">
      {fields.map((field) => (
        <label key={field.name} className="min-w-40 text-xs text-text-3">
          {field.label}
          {field.type === "select" ? (
            <select name={field.name} defaultValue={field.value ?? ""} className={staffFieldClass}>
              <option value="">All</option>
              {field.options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          ) : (
            <input name={field.name} defaultValue={field.value ?? ""} placeholder={field.placeholder} className={staffFieldClass} />
          )}
        </label>
      ))}
      <Button type="submit">Filter</Button>
      <Link href={resetHref} className="pb-3 text-sm text-text-3 hover:text-accent">
        Clear
      </Link>
    </form>
  );
}

/** Prev/Next links that keep the current filters. */
export function StaffPager({
  basePath,
  params,
  page,
  totalPages,
  totalDocs,
}: {
  basePath: string;
  params: Record<string, string | undefined>;
  page: number;
  totalPages: number;
  totalDocs: number;
}) {
  const href = (target: number) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) if (value) query.set(key, value);
    if (target > 1) query.set("page", String(target));
    const text = query.toString();
    return text ? `${basePath}?${text}` : basePath;
  };
  return (
    <nav className="mt-4 flex items-center justify-between text-sm text-text-3" aria-label="Pagination">
      <span>
        {totalDocs} total, page {page} of {Math.max(totalPages, 1)}
      </span>
      <span className="flex gap-4">
        {page > 1 ? <Link href={href(page - 1)} className="hover:text-accent">Previous</Link> : null}
        {page < totalPages ? <Link href={href(page + 1)} className="hover:text-accent">Next</Link> : null}
      </span>
    </nav>
  );
}
