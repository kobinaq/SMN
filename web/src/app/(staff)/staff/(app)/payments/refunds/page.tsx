import Link from "next/link";
import { HandleRefundForm } from "@/components/staff/HandleRefundForm";
import { StaffEmpty, StaffPageHeader, StaffPanel } from "@/components/staff/ui";
import { Chip } from "@/components/ui/Chip";
import { requireStaff } from "@/lib/auth/staff";
import { STAFF_REFUNDS_ROLES } from "@/lib/staff/nav-access";
import { pageTitle } from "@/lib/brand";
import { getPayloadClient } from "@/lib/payload";
import { refundFlags, selectRefundQueue } from "@/lib/payments/refund-queue";
import { formatPesewas } from "@/lib/programs/display";
import { loadItemNames, memberLabel, paymentItemLabel, relId } from "@/lib/staff/payment-items";
import { firstParam, type SearchParams } from "@/lib/staff/payments-filter";
import { staffAccess } from "@/lib/staff/records";
import { canStaff } from "@/lib/staff-permissions";

export const metadata = { title: pageTitle("Refunds to handle", { staff: true }) };

export default async function RefundQueuePage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const staff = await requireStaff(STAFF_REFUNDS_ROLES, "/staff/payments/refunds");
  const tab = firstParam((await searchParams).tab) === "handled" ? "handled" : "open";
  const canHandle = canStaff(staff, "support");
  const payload = await getPayloadClient();

  const result = await payload.find({
    collection: "payments",
    where: { status: { equals: "needs_refund" } },
    depth: 1,
    limit: 200,
    pagination: false,
    sort: "-updatedAt",
    ...staffAccess(staff),
  });
  const { pending, handled } = selectRefundQueue(result.docs as unknown as Record<string, unknown>[]);
  const rows = tab === "handled" ? handled : pending;

  const names = await loadItemNames(payload, rows);
  const staffIds = [...new Set(rows.map((p) => relId(p.handledBy)).filter((id): id is number => id != null))];
  const staffNames = new Map<number, string>();
  if (staffIds.length) {
    const users = await payload.find({ collection: "users", where: { id: { in: staffIds } }, depth: 0, limit: staffIds.length, pagination: false, ...staffAccess(staff) });
    for (const user of users.docs) staffNames.set(Number(user.id), user.name?.trim() || user.email);
  }

  return (
    <div className="space-y-6">
      <StaffPageHeader eyebrow="Payments" title="Refunds to handle" hint="Refund the learner in the Paystack dashboard first, then mark handled here." />
      <div className="flex gap-2" role="tablist" aria-label="Refund queue">
        <Link href="/staff/payments/refunds" role="tab" aria-selected={tab === "open"} className="inline-flex min-h-11 items-center">
          <Chip tone={tab === "open" ? "accent" : "neutral"}>Open · {pending.length}</Chip>
        </Link>
        <Link href="/staff/payments/refunds?tab=handled" role="tab" aria-selected={tab === "handled"} className="inline-flex min-h-11 items-center">
          <Chip tone={tab === "handled" ? "accent" : "neutral"}>Handled · {handled.length}</Chip>
        </Link>
      </div>
      <StaffPanel>
        {rows.length ? (
          <ul className="divide-y divide-edge-subtle">
            {rows.map((payment) => {
              const flags = refundFlags(payment);
              const handledBy = relId(payment.handledBy);
              return (
                <li key={String(payment.id)} className="flex flex-col gap-4 py-4 md:flex-row md:items-start md:justify-between">
                  <div className="min-w-0 space-y-1 text-sm">
                    <Link href={`/staff/payments/${payment.id}`} className="font-medium text-text-1 hover:text-accent">
                      {String(payment.paystackReference)}
                    </Link>
                    <p className="text-text-2">
                      {memberLabel(payment.member)} · {paymentItemLabel(payment, names)} ·{" "}
                      {formatPesewas(Number(payment.amount), String(payment.currency)) ?? "-"}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {flags.seatUnavailable ? <Chip tone="warn">Seat was taken while paying</Chip> : null}
                      {flags.amountMismatch ? (
                        <Chip tone="danger">
                          Amount mismatch
                          {flags.amountMismatch.paidAmount != null
                            ? ` (paid ${formatPesewas(flags.amountMismatch.paidAmount, flags.amountMismatch.paidCurrency ?? String(payment.currency))})`
                            : ""}
                        </Chip>
                      ) : null}
                    </div>
                    {tab === "handled" ? (
                      <p className="text-text-3">
                        Handled by {handledBy != null ? (staffNames.get(handledBy) ?? `staff ${handledBy}`) : "-"} on{" "}
                        {new Date(String(payment.handledAt)).toLocaleString("en-GH")}: {String(payment.handledNote ?? "")}
                      </p>
                    ) : null}
                  </div>
                  {tab === "open" && canHandle ? <HandleRefundForm paymentId={String(payment.id)} /> : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <StaffEmpty>{tab === "open" ? "Nothing waiting for a refund." : "No handled refunds yet."}</StaffEmpty>
        )}
      </StaffPanel>
    </div>
  );
}
