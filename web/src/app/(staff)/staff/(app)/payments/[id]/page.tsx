import Link from "next/link";
import { notFound } from "next/navigation";
import { HandleRefundForm } from "@/components/staff/HandleRefundForm";
import { PaymentStatusChip } from "@/components/staff/PaymentStatusChip";
import { StaffPageHeader, StaffPanel } from "@/components/staff/ui";
import { requireStaff } from "@/lib/auth/staff";
import { STAFF_PAYMENTS_ROLES } from "@/lib/staff/nav-access";
import { pageTitle } from "@/lib/brand";
import { getPayloadClient } from "@/lib/payload";
import { isHandled, refundFlags } from "@/lib/payments/refund-queue";
import { formatPesewas } from "@/lib/programs/display";
import { loadItemNames, memberLabel, paymentItemLabel, relId } from "@/lib/staff/payment-items";
import { PAYMENT_KIND_LABELS, type PaymentKind } from "@/lib/staff/payments-filter";
import { getCollectionDoc, staffAccess } from "@/lib/staff/records";
import { canStaff } from "@/lib/staff-permissions";

export const metadata = { title: pageTitle("Payment", { staff: true }) };

function Line({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-text-3">{label}</dt>
      <dd className="mt-1 whitespace-pre-wrap text-sm text-text-1">{children || "-"}</dd>
    </div>
  );
}

export default async function PaymentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const staff = await requireStaff(STAFF_PAYMENTS_ROLES, "/staff/payments");
  const { id } = await params;
  const payload = await getPayloadClient();
  let payment;
  try {
    payment = await getCollectionDoc(payload, staff, "payments", id, 1);
  } catch {
    notFound();
  }

  const names = await loadItemNames(payload, [payment]);
  const flags = refundFlags(payment);
  const memberId = relId(payment.member);
  const handledById = relId(payment.handledBy);
  const handler = handledById != null ? await payload.findByID({ collection: "users", id: handledById, depth: 0, ...staffAccess(staff) }).catch(() => null) : null;
  const enrollmentId = relId(payment.enrollment);
  const registrationId = relId(payment.eventRegistration);
  const cohortId = relId(payment.cohort);
  const eventId = relId(payment.event);
  const courseId = relId(payment.course);
  const kind = String(payment.kind) as PaymentKind;
  const canHandle = canStaff(staff, "support");
  const needsRefund = payment.status === "needs_refund";

  return (
    <div className="space-y-6">
      <StaffPageHeader eyebrow="Payments" title={String(payment.paystackReference)} description={`${PAYMENT_KIND_LABELS[kind] ?? kind} payment`} />
      <StaffPanel>
        <dl className="grid gap-5 md:grid-cols-2">
          <Line label="Status">
            <PaymentStatusChip status={String(payment.status)} />
          </Line>
          <Line label="Amount">{formatPesewas(Number(payment.amount), String(payment.currency))}</Line>
          <Line label="Paystack reference">{String(payment.paystackReference)}</Line>
          <Line label="Created">{payment.createdAt ? new Date(payment.createdAt).toLocaleString("en-GH") : ""}</Line>
          <Line label="Member">
            {memberId != null ? (
              <Link href={`/staff/members?member=${memberId}`} className="text-accent hover:underline">
                {memberLabel(payment.member)}
              </Link>
            ) : null}
          </Line>
          <Line label="Item">
            {paymentItemLabel(payment, names)}
            {cohortId != null ? <> (<Link href={`/staff/learning/cohorts`} className="text-accent hover:underline">cohort</Link>)</> : null}
            {eventId != null ? <> (<Link href={`/staff/events/${eventId}`} className="text-accent hover:underline">event</Link>)</> : null}
            {courseId != null ? <> (<Link href={`/staff/learning/courses/${courseId}`} className="text-accent hover:underline">course</Link>)</> : null}
          </Line>
          <Line label="Enrollment">
            {enrollmentId != null ? (
              <Link href={`/staff/enrollments/${enrollmentId}`} className="text-accent hover:underline">
                Enrollment {enrollmentId}
              </Link>
            ) : null}
          </Line>
          <Line label="Event registration">
            {registrationId != null ? (
              <Link href={`/staff/events/${eventId ?? ""}`} className="text-accent hover:underline">
                Registration {registrationId}
              </Link>
            ) : null}
          </Line>
        </dl>
      </StaffPanel>

      {flags.seatUnavailable || flags.amountMismatch ? (
        <StaffPanel>
          <h2 className="font-display text-lg text-text-1">Why this needs a refund</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-text-2">
            {flags.seatUnavailable ? <li>The last seat was taken while this learner was paying, so they were not enrolled.</li> : null}
            {flags.amountMismatch ? (
              <li>
                Paystack reported a different amount from the price
                {flags.amountMismatch.paidAmount != null
                  ? `: paid ${formatPesewas(flags.amountMismatch.paidAmount, flags.amountMismatch.paidCurrency ?? String(payment.currency))}, expected ${formatPesewas(Number(payment.amount), String(payment.currency))}`
                  : ""}
                .
              </li>
            ) : null}
          </ul>
        </StaffPanel>
      ) : null}

      {needsRefund ? (
        <StaffPanel>
          <h2 className="font-display text-lg text-text-1">Refund handling</h2>
          <p className="mt-1 text-sm text-text-2">Refund the learner in the Paystack dashboard first, then mark handled here.</p>
          {isHandled(payment) ? (
            <p className="mt-3 text-sm text-text-1">
              Handled by {handler ? handler.name?.trim() || handler.email : `staff ${handledById ?? ""}`} on{" "}
              {new Date(payment.handledAt).toLocaleString("en-GH")}: {String(payment.handledNote ?? "")}
            </p>
          ) : canHandle ? (
            <div className="mt-3">
              <HandleRefundForm paymentId={String(payment.id)} />
            </div>
          ) : (
            <p className="mt-3 text-sm text-text-3">Not handled yet. Support staff can mark it handled.</p>
          )}
        </StaffPanel>
      ) : null}
    </div>
  );
}
