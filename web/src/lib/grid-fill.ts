/**
 * Hairline grids (`gap-px` on an edge-colored background) show the background
 * as an empty tile when the last row isn't full. These classes stretch the
 * last item across the gap at each breakpoint, and reset the stretch where a
 * wider breakpoint has a full row. Class strings are literal so Tailwind
 * finds them.
 */
type Breakpoint = "sm" | "md" | "lg";
export type GridColumns = Partial<Record<Breakpoint, 2 | 3 | 4>>;

const SPAN: Record<Breakpoint, Record<1 | 2 | 3 | 4, string>> = {
  sm: { 1: "sm:col-span-1", 2: "sm:col-span-2", 3: "sm:col-span-3", 4: "sm:col-span-4" },
  md: { 1: "md:col-span-1", 2: "md:col-span-2", 3: "md:col-span-3", 4: "md:col-span-4" },
  lg: { 1: "lg:col-span-1", 2: "lg:col-span-2", 3: "lg:col-span-3", 4: "lg:col-span-4" },
};

const ORDER: Breakpoint[] = ["sm", "md", "lg"];

export function gridFillSpan(index: number, count: number, columns: GridColumns): string | undefined {
  if (count <= 0 || index !== count - 1) return undefined;
  const classes: string[] = [];
  let spanning = false;
  for (const bp of ORDER) {
    const n = columns[bp];
    if (!n) continue;
    const remainder = count % n;
    if (remainder === 0) {
      if (spanning) classes.push(SPAN[bp][1]);
      spanning = false;
      continue;
    }
    const span = (n - remainder + 1) as 1 | 2 | 3 | 4;
    classes.push(SPAN[bp][span]);
    spanning = span > 1;
  }
  return classes.length ? classes.join(" ") : undefined;
}
