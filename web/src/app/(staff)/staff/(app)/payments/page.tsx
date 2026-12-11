import Link from "next/link";
import { StaffFilterBar, StaffPager } from "@/components/staff/StaffFilterBar";
import { StaffPageHeader, StaffPanel, StaffTable } from "@/components/staff/ui";
import { PaymentStatusChip } from "@/components/staff/PaymentStatusChip";
import { Chip } from "@/components/ui/Chip";
import { requireStaff } from "@/lib/auth/staff";
import { STAFF_PAYMENTS_ROLES } from "@/lib/staff/nav-access";
import { pageTitle } from "@/lib/brand";
import { getPayloadClient } from "@/lib/payload";
import { pendingRefundWhere } from "@/lib/payments/refund-queue";
import { formatPesewas } from "@/lib/programs/display";
import { loadItemNames, memberLabel, paymentItemLabel } from "@/lib/staff/payment-items";
import {
  buildPaymentsWhere,
  PAYMENT_KIND_LABELS,
  PAYMENT_KINDS,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUSES,
  parsePaymentFilter,
  STAFF_PAGE_SIZE,
  type SearchParams,
} from "@/lib/staff/payments-filter";
import { staffAccess } from "@/lib/staff/records";

export const metadata = { title: pageTitle("Payments", { staff: true }) };

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const staff = await requireStaff(STAFF_PAYMENTS_ROLES, "/staff/payments");
  const filter = parsePaymentFilter(await searchParams);
  const payload = await getPayloadClient();
  const access = staffAccess(staff);

  const [result, pending] = await Promise.all([
    payload.find({
      collection: "payments",
      where: buildPaymentsWhere(filter) as never,
      depth: 1,
      limit: STAFF_PAGE_SIZE,
      page: filter.page,
      sort: "-createdAt",
      ...access,
    }),
    payload.count({ collection: "payments", where: pendingRefundWhere as never, ...access }),
  ]);
  const docs = result.docs as unknown as Record<string, unknown>[];
  const names = await loadItemNames(payload, docs);

  return (
    <div className="space-y-6">
      <StaffPageHeader eyebrow="Commerce" title="Payments" hint="Online payments from Paystack, newest first.">
        <Link href="/staff/payments/refunds" className="inline-flex min-h-11 items-center">
          <Chip tone={pending.totalDocs ? "warn" : "neutral"}>Needs refund · {pending.totalDocs}</Chip>
        </Link>
      </StaffPageHeader>
      <StaffPanel>
        <StaffFilterBar
          resetHref="/staff/payments"
          fields={[
            { name: "q", label: "Reference, member or item", type: "text", value: filter.q },
            {
              name: "status",
              label: "Status",
              type: "select",
              value: filter.status,
              options: PAYMENT_STATUSES.map((value) => ({ value, label: PAYMENT_STATUS_LABELS[value] })),
            },
            {
              name: "kind",
              label: "Item kind",
              type: "select",
              value: filter.kind,
              options: PAYMENT_KINDS.map((value) => ({ value, label: PAYMENT_KIND_LABELS[value] })),
            },
          ]}
        />
        <StaffTable
          empty="No payments match."
          columns={["Reference", "Member", "Item", "Amount", "Status", "Date"]}
          rows={docs.map((doc) => ({
            key: String(doc.id),
            href: `/staff/payments/${doc.id}`,
            cells: [
              String(doc.paystackReference),
              memberLabel(doc.member),
              paymentItemLabel(doc, names),
              formatPesewas(Number(doc.amount), String(doc.currency)) ?? "-",
              <PaymentStatusChip key="s" status={String(doc.status)} />,
              doc.createdAt ? new Date(String(doc.createdAt)).toLocaleDateString("en-GH") : "-",
            ],
          }))}
        />
        <StaffPager
          basePath="/staff/payments"
          params={{ q: filter.q, status: filter.status, kind: filter.kind }}
          page={result.page ?? filter.page}
          totalPages={result.totalPages}
          totalDocs={result.totalDocs}
        />
      </StaffPanel>
    </div>
  );
}
