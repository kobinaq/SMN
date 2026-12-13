import { notFound } from "next/navigation";
import { StaffDeleteButton, StaffRecordForm } from "@/components/staff/StaffRecordForm";
import { StaffPageHeader, StaffPanel } from "@/components/staff/ui";
import { Button } from "@/components/ui/Button";
import { requireStaff } from "@/lib/auth/staff";
import { pageTitle } from "@/lib/brand";
import { getPayloadClient } from "@/lib/payload";
import { cohortFields } from "@/lib/staff/field-defs";
import { pesewasToCedis } from "@/lib/staff/money";
import { PROGRAMS_HREF, PROGRAMS_ROLES } from "@/lib/staff/programs";
import { getCollectionDoc, listCollection, relationId, toDateTimeLocal } from "@/lib/staff/records";

export const metadata = { title: pageTitle("Cohort", { staff: true }) };

type Props = { params: Promise<{ id: string }> };

export default async function StaffProgramCohortPage({ params }: Props) {
  const staff = await requireStaff([...PROGRAMS_ROLES], PROGRAMS_HREF);
  const { id } = await params;
  const payload = await getPayloadClient();
  let cohort;
  try {
    cohort = await getCollectionDoc(payload, staff, "cohorts", id, 0);
  } catch {
    notFound();
  }
  const programs = await listCollection(payload, staff, "courses", { limit: 100, sort: "title" });
  const programId = relationId(cohort.course);
  const program = programs.docs.find((doc) => String(doc.id) === programId);
  const programHref = `${PROGRAMS_HREF}/${programId}`;

  return (
    <div className="space-y-6">
      <StaffPageHeader eyebrow={program?.title ?? "Programs and prices"} title={cohort.name}>
        <Button href={programHref} variant="secondary">
          Back to program
        </Button>
      </StaffPageHeader>
      <StaffPanel>
        <StaffRecordForm
          collection="cohorts"
          action="update"
          id={cohort.id}
          fields={cohortFields(programs.docs.map((doc) => ({ id: doc.id, title: doc.title })))}
          initial={{
            course: programId,
            name: cohort.name,
            status: cohort.status,
            seats: cohort.seats,
            startsAt: toDateTimeLocal(cohort.startsAt),
            endsAt: toDateTimeLocal(cohort.endsAt),
            applicationDeadline: toDateTimeLocal(cohort.applicationDeadline),
            priceCedis: pesewasToCedis(cohort.price),
            meetingUrl: cohort.meetingUrl,
          }}
          submitLabel="Save cohort"
          onSuccessHref={`${PROGRAMS_HREF}/cohorts/${cohort.id}`}
        />
      </StaffPanel>
      <div>
        <StaffDeleteButton collection="cohorts" id={cohort.id} redirectTo={programHref} />
      </div>
    </div>
  );
}
