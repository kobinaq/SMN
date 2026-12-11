import Link from "next/link";
import { StaffFilterBar, StaffPager } from "@/components/staff/StaffFilterBar";
import { StaffPageHeader, StaffPanel, StaffStatus, StaffTable } from "@/components/staff/ui";
import { requireStaff } from "@/lib/auth/staff";
import { STAFF_ENROLLMENTS_ROLES } from "@/lib/staff/nav-access";
import { pageTitle } from "@/lib/brand";
import { getPayloadClient } from "@/lib/payload";
import { memberLabel, relId } from "@/lib/staff/payment-items";
import {
  buildEnrollmentsWhere,
  ENROLLMENT_OFFERING_LABELS,
  ENROLLMENT_OFFERINGS,
  ENROLLMENT_STATUSES,
  parseEnrollmentFilter,
} from "@/lib/staff/enrollments-filter";
import { STAFF_PAGE_SIZE, type SearchParams } from "@/lib/staff/payments-filter";
import { staffAccess } from "@/lib/staff/records";

export const metadata = { title: pageTitle("Enrollments", { staff: true }) };

export default async function EnrollmentsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const staff = await requireStaff(STAFF_ENROLLMENTS_ROLES, "/staff/enrollments");
  const filter = parseEnrollmentFilter(await searchParams);
  const payload = await getPayloadClient();

  const result = await payload.find({
    collection: "enrollments",
    where: buildEnrollmentsWhere(filter) as never,
    depth: 1,
    limit: STAFF_PAGE_SIZE,
    page: filter.page,
    sort: "-createdAt",
    ...staffAccess(staff),
  });

  return (
    <div className="space-y-6">
      <StaffPageHeader eyebrow="Learning" title="Enrollments" hint="Who is enrolled in what, and the payment behind it." />
      <StaffPanel>
        <StaffFilterBar
          resetHref="/staff/enrollments"
          fields={[
            { name: "q", label: "Member or item", type: "text", value: filter.q },
            {
              name: "status",
              label: "Status",
              type: "select",
              value: filter.status,
              options: ENROLLMENT_STATUSES.map((value) => ({ value, label: value })),
            },
            {
              name: "offering",
              label: "Offering",
              type: "select",
              value: filter.offering,
              options: ENROLLMENT_OFFERINGS.map((value) => ({ value, label: ENROLLMENT_OFFERING_LABELS[value] })),
            },
          ]}
        />
        <StaffTable
          empty="No enrollments match."
          columns={["Member", "Item", "Offering", "Source", "Status", "Payment"]}
          rows={result.docs.map((doc) => {
            const paymentId = relId(doc.payment);
            return {
              key: String(doc.id),
              href: `/staff/enrollments/${doc.id}`,
              cells: [
                memberLabel(doc.member),
                doc.programName,
                doc.offering ? ENROLLMENT_OFFERING_LABELS[doc.offering] : "-",
                doc.source,
                <StaffStatus key="s" value={doc.status} />,
                paymentId != null ? (
                  <Link key="p" href={`/staff/payments/${paymentId}`} className="text-accent hover:underline">
                    View payment
                  </Link>
                ) : (
                  "-"
                ),
              ],
            };
          })}
        />
        <StaffPager
          basePath="/staff/enrollments"
          params={{ q: filter.q, status: filter.status, offering: filter.offering }}
          page={result.page ?? filter.page}
          totalPages={result.totalPages}
          totalDocs={result.totalDocs}
        />
      </StaffPanel>
    </div>
  );
}
