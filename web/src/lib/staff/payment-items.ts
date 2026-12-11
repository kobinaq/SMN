/**
 * Resolves what a payment was for. Payments keep their item links at depth 0,
 * so list and detail pages look the names up in one batched query per collection.
 */
import type { Payload } from "payload";
import { PAYMENT_KIND_LABELS, type PaymentKind } from "@/lib/staff/payments-filter";

type Doc = Record<string, unknown>;

export function relId(value: unknown): number | null {
  const raw = value && typeof value === "object" && "id" in value ? (value as { id: unknown }).id : value;
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export type ItemRef = { label: string; href?: string };

const COLLECTIONS = [
  { key: "event", collection: "events", field: "title" },
  { key: "course", collection: "lms-courses", field: "title" },
  { key: "cohort", collection: "cohorts", field: "name" },
  { key: "enrollment", collection: "enrollments", field: "programName" },
] as const;

type Names = Record<(typeof COLLECTIONS)[number]["key"], Map<number, string>>;

export async function loadItemNames(payload: Payload, payments: Doc[]): Promise<Names> {
  const names = {} as Names;
  await Promise.all(
    COLLECTIONS.map(async ({ key, collection, field }) => {
      const map = new Map<number, string>();
      names[key] = map;
      const ids = [...new Set(payments.map((p) => relId(p[key])).filter((id): id is number => id != null))];
      if (!ids.length) return;
      const found = await payload.find({
        collection,
        where: { id: { in: ids } },
        depth: 0,
        limit: ids.length,
        pagination: false,
        overrideAccess: true,
        select: { [field]: true } as never,
      });
      for (const doc of found.docs as unknown as Doc[]) map.set(Number(doc.id), String(doc[field] ?? ""));
    }),
  );
  return names;
}

/** Display name of the item a payment bought, falling back to the kind label. */
export function paymentItemLabel(payment: Doc, names: Names): string {
  const kind = String(payment.kind) as PaymentKind;
  const lookup = (key: keyof Names) => {
    const id = relId(payment[key]);
    return id != null ? names[key].get(id) : undefined;
  };
  const named =
    kind === "event" ? lookup("event") : kind === "course" ? lookup("course") : kind === "cohort" ? lookup("cohort") : lookup("enrollment");
  return named || PAYMENT_KIND_LABELS[kind] || String(payment.kind);
}

/** Member shown as "Name (email)" from a populated member, else the id. */
export function memberLabel(member: unknown): string {
  if (member && typeof member === "object") {
    const m = member as Doc;
    return String(m.name || m.email || m.id);
  }
  return member == null ? "-" : `Member ${member}`;
}
