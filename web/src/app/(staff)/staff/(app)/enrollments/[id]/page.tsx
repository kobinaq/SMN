import Link from "next/link";
import { notFound } from "next/navigation";
import { StaffPageHeader, StaffPanel, StaffStatus } from "@/components/staff/ui";
import { requireStaff } from "@/lib/auth/staff";
import { STAFF_ENROLLMENTS_ROLES } from "@/lib/staff/nav-access";
import { pageTitle } from "@/lib/brand";
import { getPayloadClient } from "@/lib/payload";
import { memberLabel, relId } from "@/lib/staff/payment-items";
import { ENROLLMENT_OFFERING_LABELS } from "@/lib/staff/enrollments-filter";
import { getCollectionDoc } from "@/lib/staff/records";

export const metadata = { title: pageTitle("Enrollment", { staff: true }) };

function Line({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-text-3">{label}</dt>
      <dd className="mt-1 text-sm text-text-1">{children || "-"}</dd>
    </div>
  );
}

const nameOf = (value: unknown, field: string) =>
  value && typeof value === "object" ? String((value as Record<string, unknown>)[field] ?? "") : "";

export default async function EnrollmentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const staff = await requireStaff(STAFF_ENROLLMENTS_ROLES, "/staff/enrollments");
  const { id } = await params;
  const payload = await getPayloadClient();
  let doc;
  try {
    doc = await getCollectionDoc(payload, staff, "enrollments", id, 1);
  } catch {
    notFound();
  }

  const memberId = relId(doc.member);
  const paymentId = relId(doc.payment);
  const courseId = relId(doc.course);
  const cohortName = nameOf(doc.cohort, "name");

  return (
    <div className="space-y-6">
      <StaffPageHeader eyebrow="Enrollments" title={String(doc.programName)} description={doc.offering ? ENROLLMENT_OFFERING_LABELS[doc.offering as keyof typeof ENROLLMENT_OFFERING_LABELS] : String(doc.programType ?? "")} />
      <StaffPanel>
        <dl className="grid gap-5 md:grid-cols-2">
          <Line label="Status">
            <StaffStatus value={String(doc.status)} />
          </Line>
          <Line label="Source">{String(doc.source ?? "")}</Line>
          <Line label="Member">
            {memberId != null ? (
              <Link href={`/staff/members?member=${memberId}`} className="text-accent hover:underline">
                {memberLabel(doc.member)}
              </Link>
            ) : null}
          </Line>
          <Line label="Item">
            {cohortName ? (
              <Link href="/staff/learning/cohorts" className="text-accent hover:underline">
                {cohortName}
              </Link>
            ) : courseId != null ? (
              <Link href={`/staff/learning/courses/${courseId}`} className="text-accent hover:underline">
                {nameOf(doc.course, "title") || `Course ${courseId}`}
              </Link>
            ) : (
              String(doc.programName)
            )}
          </Line>
          <Line label="Payment">
            {paymentId != null ? (
              <Link href={`/staff/payments/${paymentId}`} className="text-accent hover:underline">
                Payment {paymentId}
              </Link>
            ) : null}
          </Line>
          <Line label="External reference">{String(doc.externalReference ?? "")}</Line>
          <Line label="Created">{doc.createdAt ? new Date(doc.createdAt).toLocaleString("en-GH") : ""}</Line>
        </dl>
      </StaffPanel>
    </div>
  );
}
